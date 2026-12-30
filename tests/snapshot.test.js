'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { git, gitProject } = require('./helpers');
const { snapshot, exists, changes, head } = require('../scripts/lib/snapshot');

test('a snapshot holds tracked and new files, and leaves the index and the files alone', () => {
    const { repo, root } = gitProject();
    const before = snapshot(root);
    assert.match(before, /^[0-9a-f]{40}$/);
    assert.ok(exists(root, before));
    fs.appendFileSync(path.join(root, 'src', 'a.js'), 'const b = 2;\n');
    fs.writeFileSync(path.join(root, 'src', 'new.js'), 'const c = 3;\n');
    const status = git(repo, 'status', '--porcelain');
    const after = snapshot(root);
    assert.deepEqual(changes(root, before, after), ['M\tsrc/a.js', 'A\tsrc/new.js']);
    assert.equal(git(repo, 'status', '--porcelain'), status, 'the index and the working tree are as they were');
    assert.equal(git(repo, 'diff', '--cached', '--name-only'), '', 'nothing was staged');
    assert.equal(snapshot(root), after, 'the same tree gives the same id');
});

test('.specs/ and ignored files stay out of a snapshot, tracked or not', () => {
    const { repo, root, dir } = gitProject();
    fs.writeFileSync(path.join(repo, '.gitignore'), 'dist/\n');
    git(repo, 'add', '-A');
    git(repo, '-c', 'user.name=fixture', '-c', 'user.email=fixture@example.com', 'commit', '-q', '-m', 'track .specs');
    const before = snapshot(root);
    fs.appendFileSync(path.join(dir, 'context.md'), '\n- a new entry\n');
    fs.mkdirSync(path.join(root, 'dist'));
    fs.writeFileSync(path.join(root, 'dist', 'bundle.js'), 'built');
    assert.equal(snapshot(root), before);
    assert.doesNotMatch(git(repo, 'ls-tree', '-r', '--name-only', before), /\.specs|dist/);
});

test('a project in a subfolder of the repository snapshots the whole repository, without its .specs/', () => {
    const { repo, root } = gitProject('AB-1', [], path.join('packages', 'app'));
    const before = snapshot(root);
    fs.writeFileSync(path.join(repo, 'shared.js'), 'outside the project root\n');
    assert.deepEqual(changes(root, before, snapshot(root)), ['A\tshared.js']);
    assert.doesNotMatch(git(repo, 'ls-tree', '-r', '--name-only', before), /\.specs/);
});

test('outside a git work tree there is no snapshot', () => {
    const plain = fs.mkdtempSync(path.join(os.tmpdir(), 'ffloww-plain-'));
    assert.equal(snapshot(plain), null);
    assert.equal(exists(plain, '4b825dc642cb6eb9a060e54bf8d69288fbee4904'), false);
});

test('an edit as new as the index itself is still in the snapshot', () => {
    const { repo, root } = gitProject();
    const file = path.join(root, 'src', 'a.js');
    const index = path.join(repo, '.git', 'index');
    // The file and the index share a second in the past, as right after a commit: git
    // then cannot tell an edit of the same size from the stat alone, and re-reads the file.
    const past = new Date(Date.now() - 60000);
    git(repo, 'config', 'core.trustctime', 'false');
    fs.utimesSync(file, past, past);
    git(repo, 'update-index', '--refresh');
    fs.utimesSync(index, past, past);
    const before = snapshot(root);
    fs.writeFileSync(file, 'const a = 2;\n');
    fs.utimesSync(file, past, past);
    assert.deepEqual(changes(root, before, snapshot(root)), ['M\tsrc/a.js']);
});

test('a snapshot can keep .specs/, for a tree that stands for a commit of the work', () => {
    const { root } = gitProject();
    const plain = snapshot(root);
    const whole = snapshot(root, { specs: true });
    assert.notEqual(whole, plain);
    assert.ok(changes(root, plain, whole).every((line) => /^A\t\.specs\//.test(line)));
    assert.match(head(root), /^[0-9a-f]{7,}$/);
    assert.equal(head(fs.mkdtempSync(path.join(os.tmpdir(), 'ffloww-nogit-'))), null);
});

test('a project that ignores .specs/ is snapshotted like any other', () => {
    const { repo, root } = gitProject();
    fs.writeFileSync(path.join(repo, '.gitignore'), '.specs/\n');
    const before = snapshot(root);
    assert.match(before, /^[0-9a-f]{40}$/);
    fs.writeFileSync(path.join(root, 'src', 'new.js'), 'const c = 3;\n');
    assert.deepEqual(changes(root, before, snapshot(root)), ['A\tsrc/new.js']);
    assert.equal(git(repo, 'ls-tree', '-r', '--name-only', snapshot(root, { specs: true })).includes('.specs/'), false, 'ignored, so it stays out even when asked for');
});

/** Commit everything, then give the paths of a pattern a git clean filter: a command git runs while it adds them. */
function filtered(repo, pattern, clean) {
    fs.writeFileSync(path.join(repo, '.gitattributes'), `${pattern} filter=fixture\n`);
    git(repo, 'add', '-A');
    git(repo, '-c', 'user.name=fixture', '-c', 'user.email=fixture@example.com', 'commit', '-q', '-m', 'track .specs');
    git(repo, 'config', 'filter.fixture.clean', clean);
    git(repo, 'config', 'filter.fixture.required', 'true');
}

test('a log that grows while the snapshot is taken does not cost the tree: proofs can run side by side', () => {
    const { repo, root, dir } = gitProject();
    const before = snapshot(root);
    const log = path.join(dir, 'evidence', 'run.log');
    fs.mkdirSync(path.dirname(log), { recursive: true });
    fs.writeFileSync(log, 'started\n');
    // The filter stands for another proof's runner: the log it writes changes after git staged it.
    filtered(repo, '*.log', `cat && echo more >> '${path.relative(repo, log)}'`);
    fs.appendFileSync(log, 'a line of the run\n');
    const reasons = [];
    const tree = snapshot(root, { failed: (why) => reasons.push(why) });
    assert.deepEqual(reasons, []);
    assert.match(tree, /^[0-9a-f]{40}$/);
    assert.match(fs.readFileSync(log, 'utf8'), /more\n$/, 'the log did change under the snapshot');
    assert.deepEqual(changes(root, before, tree), ['A\t.gitattributes'], '.specs/ is still left out');
    assert.equal(git(repo, 'diff', '--cached', '--name-only'), '', 'nothing was staged');
});

test('a snapshot git refuses says why; outside git there is nothing to say', () => {
    const { repo, root } = gitProject();
    filtered(repo, 'src/new.js', 'false');
    fs.writeFileSync(path.join(root, 'src', 'new.js'), 'const c = 3;\n');
    const reasons = [];
    assert.equal(snapshot(root, { failed: (why) => reasons.push(why) }), null);
    assert.equal(reasons.length, 1);
    assert.match(reasons[0], /^git add: (error|fatal): .*(filter|new\.js)/);
    assert.doesNotMatch(reasons[0], /\n/);
    const plain = fs.mkdtempSync(path.join(os.tmpdir(), 'ffloww-plain-'));
    assert.equal(snapshot(plain, { failed: (why) => reasons.push(why) }), null);
    assert.equal(reasons.length, 1);
});
