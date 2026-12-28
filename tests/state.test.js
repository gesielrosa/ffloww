'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { run, project, git, gitProject } = require('./helpers');
const { parseState, frontMatter, nextMove } = require('../scripts/state');

function setup() {
    const p = project('AB-1', [['01', 'exporter'], ['02', 'button']]);
    const state = (...args) => run('state.js', ['AB-1', '--root', p.root, ...args]);
    const read = () => fs.readFileSync(path.join(p.dir, 'state.md'), 'utf8');
    return { ...p, state, read };
}

test('a fresh state parses and round-trips', () => {
    const { read } = setup();
    const s = parseState(read());
    assert.equal(s.fields.phase, 'start');
    assert.equal(s.fields.current_step, null);
    assert.equal(s.fields.proof_definition, '');
    assert.deepEqual(s.fields.steps, []);
    assert.equal(frontMatter(s.fields, s.extra), read().match(/^---\n[\s\S]*?\n---\n/)[0]);
});

test('phases move forward freely; back needs a reason', () => {
    const { state, read } = setup();
    assert.equal(state('phase', 'understand').code, 0);
    assert.equal(state('phase', 'plan').code, 0);
    const back = state('phase', 'explore');
    assert.equal(back.code, 1);
    assert.match(back.out, /regression: pass --reason/);
    assert.equal(state('phase', 'explore', '--reason', 'missed a caller').code, 0);
    assert.match(read(), /- \d{4}-\d{2}-\d{2} — \(regression\) plan → explore: missed a caller/);
    assert.equal(state('phase', 'nowhere').code, 1);
});

test('execute and verify go back and forth without a reason', () => {
    const { state } = setup();
    state('phase', 'execute');
    assert.equal(state('phase', 'verify').code, 0);
    assert.equal(state('phase', 'execute').code, 0);
});

test('steps move one status at a time, one in progress, and sync the spec', () => {
    const { state, read, dir } = setup();
    state('add-step', '01', 'Add', 'the', 'exporter');
    state('add-step', '02', 'Wire the button');
    assert.equal(state('add-step', '02', 'dup').code, 1);
    assert.equal(state('step', '01', 'proven').code, 1);
    assert.equal(state('step', '01', 'in-progress').code, 0);
    assert.match(state('step', '02', 'in-progress').out, /step 01 is in progress/);
    assert.equal(state('step', '01', 'proven').code, 0);
    assert.match(fs.readFileSync(path.join(dir, 'steps', '01-exporter.md'), 'utf8'), /^- Status: proven <!--/m);
    assert.equal(parseState(read()).fields.current_step, '01');
    assert.equal(state('step', '01', 'done').code, 0);
    assert.equal(parseState(read()).fields.current_step, null);
    assert.equal(state('step', '01', 'todo').code, 1);
    assert.equal(state('step', '01', 'in-progress', '--reason', 'review found a bug').code, 0);
    assert.equal(parseState(read()).fields.steps[0].title, 'Add the exporter');
});

test('the next step starts once the proven one is committed, or with a reason', () => {
    const { state, read } = setup();
    state('add-step', '01', 'One');
    state('add-step', '02', 'Two');
    state('step', '01', 'in-progress');
    state('step', '01', 'proven');
    const early = state('step', '02', 'in-progress');
    assert.equal(early.code, 1);
    assert.match(early.out, /step 01 is proven but not done: commit it/);
    assert.equal(state('step', '02', 'in-progress', '--reason', 'one commit for both').code, 0);
    assert.match(read(), /step 02: todo → in-progress: one commit for both/);
});

test('remove-step only for todo steps, with a reason', () => {
    const { state, read } = setup();
    state('add-step', '01', 'One');
    state('add-step', '02', 'Two');
    assert.equal(state('remove-step', '02').code, 1);
    assert.equal(state('remove-step', '02', '--reason', 'merged into 01').code, 0);
    state('step', '01', 'in-progress');
    assert.equal(state('remove-step', '01', '--reason', 'x').code, 1);
    assert.equal(parseState(read()).fields.steps.length, 1);
});

test('set validates design_involved; repeated values are a no-op', () => {
    const { state, read } = setup();
    assert.equal(state('set', 'design_involved', 'maybe').code, 1);
    assert.equal(state('set', 'design_involved', 'true').code, 0);
    assert.equal(state('set', 'proof_definition', 'pnpm', 'test').code, 0);
    assert.equal(state('set', 'phase', 'done').code, 1);
    assert.equal(parseState(read()).fields.proof_definition, 'pnpm test');
    assert.match(state('phase', 'start').out, /\[skip\]/);
});

test('show reports the next move', () => {
    const { state } = setup();
    state('phase', 'understand');
    state('set', 'design_involved', 'true');
    assert.match(state('show').out, /Next: \/flow:design AB-1 — /);
    const json = JSON.parse(state('show', '--json').out);
    assert.equal(json.next.skill, '/flow:design');
});

test('a shipped ticket points to the optional retro', () => {
    const { state } = setup();
    for (const phase of ['understand', 'explore', 'plan', 'execute', 'verify', 'ship']) state('phase', phase);
    assert.match(state('show').out, /Next: ship it your way, then mark the phase done/);
    state('phase', 'done');
    assert.match(state('show').out, /Next: \/flow:retro AB-1 — look back at the record/);
});

test('the short route skips explore and the whole-ticket verify; the full route keeps both', () => {
    const routes = {};
    for (const route of ['full', 'short']) {
        const { state, read } = setup();
        state('phase', 'understand');
        state('set', 'design_involved', 'false');
        assert.equal(state('set', 'route', route).code, 0);
        const afterUnderstand = state('show').out;
        state('phase', 'plan');
        state('add-step', '01', 'One');
        state('phase', 'execute');
        for (const status of ['in-progress', 'proven', 'done']) state('step', '01', status);
        routes[route] = { afterUnderstand, afterSteps: state('show').out, file: read() };
    }
    assert.match(routes.full.afterUnderstand, /Next: \/flow:explore AB-1/);
    assert.match(routes.full.afterSteps, /Next: \/flow:verify AB-1/);
    assert.match(routes.short.afterUnderstand, /route: short[\s\S]*Next: \/flow:plan AB-1 — map the small change/);
    assert.match(routes.short.afterSteps, /Next: \/flow:ship AB-1/);
    assert.match(routes.short.file, /^route: short$/m);
    assert.equal(setup().state('set', 'route', 'shortest').code, 1);
});

test('a ticket of several steps is offered one review of the whole change before verify, or ship on the short route', () => {
    const steps = (n) => Array.from({ length: n }, (_, i) => ({ id: `0${i + 1}`, title: 'Step', status: 'done' }));
    const next = (n, phase = 'execute', route = 'full') => nextMove({ ticket: 'AB-1', phase, route, steps: steps(n) });
    assert.equal(next(2).skill, '/flow:verify');
    assert.match(next(2).why, /optional first: `\/flow:review AB-1`/);
    assert.doesNotMatch(next(1).why, /review/);
    assert.equal(next(2, 'verify').skill, '/flow:ship');
    assert.doesNotMatch(next(2, 'verify').why, /review/);
    assert.equal(next(2, 'execute', 'short').skill, '/flow:ship');
    assert.match(next(2, 'execute', 'short').why, /`\/flow:review AB-1`/);
});

test('Where we are is regenerated and the log keeps history', () => {
    const { state, read } = setup();
    state('phase', 'understand');
    state('set', 'design_involved', 'false');
    state('log', 'context added by the developer');
    const text = read();
    assert.match(text, /## Where we are\n\nPhase: \*\*understand\*\*\.\nNext: run `\/flow:explore AB-1`/);
    assert.match(text, /flow initialized \(phase: start\)\n- \d{4}-\d{2}-\d{2} — start → understand\n- \d{4}-\d{2}-\d{2} — context added by the developer\n$/);
});

test('reads the step shapes models write by hand, and keeps extra keys', () => {
    const text = [
        '---',
        'ticket: AB-2',
        "title: 'It''s a title'",
        'created: "2026-01-01"',
        'phase: execute',
        'design_involved: false',
        'proof_definition: "npm test"',
        'current_step: "02"',
        'owner: "gesiel"',
        'steps:',
        '  - id: "01"; title: "Semicolons"; status: done',
        '  - id: "02"',
        '    title: Block map',
        '    status: in-progress',
        '  - { id: "03", title: "Flow, with comma", status: todo }',
        '---',
        '',
        '# AB-2',
        '',
    ].join('\n');
    const s = parseState(text);
    assert.equal(s.fields.title, "It's a title");
    assert.deepEqual(s.fields.steps.map((x) => [x.id, x.title, x.status]), [
        ['01', 'Semicolons', 'done'],
        ['02', 'Block map', 'in-progress'],
        ['03', 'Flow, with comma', 'todo'],
    ]);
    assert.match(frontMatter(s.fields, s.extra), /owner: "gesiel"\n---\n$/);
    assert.equal(nextMove(s.fields).skill, '/flow:execute');
});

test('the title the tracker gives replaces the id a ticket started with', () => {
    const p = project('42');
    run('state.js', ['42', 'set', 'title', 'Export "CSV" for $1', '--root', p.root]);
    const text = fs.readFileSync(path.join(p.dir, 'state.md'), 'utf8');
    assert.equal(parseState(text).fields.title, 'Export "CSV" for $1');
    assert.match(text, /^# 42 — Export "CSV" for \$1$/m);
});

test('a title with quotes stays valid', () => {
    const p = project('AB-3');
    run('init_spec.js', ['AB-4', '--root', p.root, '--title', 'Add "CSV" export']);
    const s = parseState(fs.readFileSync(path.join(p.root, '.specs', 'AB-4', 'state.md'), 'utf8'));
    assert.equal(s.fields.title, 'Add "CSV" export');
});

test('normalize leaves a current state alone', () => {
    const { state, read } = setup();
    state('phase', 'understand');
    const before = read();
    assert.match(state('normalize').out, /\[skip\] state\.md is already in the current format/);
    assert.equal(read(), before);
});

test('normalize rewrites an older state in the current format, mapping what the flow does not know', () => {
    const { state, read, dir } = setup();
    fs.writeFileSync(path.join(dir, 'state.md'), [
        '---',
        'ticket: "AB-1"',
        'title: "Old"',
        'created: "2026-05-01"',
        'phase: execute',
        'design_involved: false',
        'proof_definition: "npm test"',
        'current_step: 01',
        'steps:',
        '  - id: 01',
        '    title: Exporter',
        '    status: done',
        '  - id: 02',
        '    title: Button',
        '    status: blocked',
        '---',
        '',
        '# AB-1 — Old',
        '',
        '## Where we are',
        '',
        'Phase: **execute**. Next: run `flow-execute`.',
        '',
        '## Navigation log',
        '',
        '- 2026-05-01 — flow initialized (phase: start)',
        '',
    ].join('\n'));
    assert.match(state('show').out, /unknown status "blocked"/);
    const unmapped = state('normalize');
    assert.equal(unmapped.code, 1);
    assert.match(unmapped.out, /step 02 has an unknown status "blocked": pass 02=<todo\|in-progress\|proven\|done>/);
    assert.equal(state('normalize', '02=paused').code, 1);

    assert.equal(state('normalize', '02=in-progress').code, 0);
    const text = read();
    assert.match(text, /^route: full$/m);
    assert.match(text, /^current_step: "02"$/m);
    assert.match(text, /- \{ id: "02", title: "Button", status: in-progress \}/);
    assert.match(text, /Next: run `\/flow:execute AB-1` to continue step 02/);
    assert.match(text, /— state\.md rewritten in the current format: step 02 blocked → in-progress; current_step 01 → 02; Status synced in 01-exporter\.md, 02-button\.md\n$/);
    assert.match(fs.readFileSync(path.join(dir, 'steps', '02-button.md'), 'utf8'), /^- Status: in-progress <!--/m);
    assert.match(state('normalize').out, /\[skip\]/);
});

test('normalize keeps one step in progress', () => {
    const { state, dir } = setup();
    state('add-step', '01', 'One');
    state('add-step', '02', 'Two');
    const file = path.join(dir, 'state.md');
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/status: todo/g, 'status: in-progress'));
    assert.match(state('normalize').out, /steps 01, 02 are all in progress/);
    assert.equal(state('normalize', '01=done').code, 0);
    assert.equal(parseState(fs.readFileSync(file, 'utf8')).fields.current_step, '02');
});

/** A git project with two planned steps and the state script bound to it. */
function gitSetup(sub = '') {
    const p = gitProject('AB-1', [['01', 'exporter'], ['02', 'button']], sub);
    const state = (...args) => run('state.js', ['AB-1', '--root', p.root, ...args]);
    const read = () => parseState(fs.readFileSync(path.join(p.dir, 'state.md'), 'utf8')).fields;
    state('add-step', '01', 'Add the exporter');
    state('add-step', '02', 'Wire the button');
    return { ...p, state, read };
}

test('a step is snapshotted when it starts and when it is proven, and diff shows its change alone', () => {
    const { repo, root, state, read } = gitSetup();
    assert.match(state('diff', '01').out, /\[skip\] step 01 has not started/);
    assert.match(state('step', '01', 'in-progress').out, /\[ok\] step 01: todo → in-progress \(01-exporter\.md Status synced; start snapshot [0-9a-f]{10}\)/);
    fs.appendFileSync(path.join(root, 'src', 'a.js'), 'const exporter = 2;\n');
    fs.writeFileSync(path.join(root, 'src', 'exporter.js'), 'module.exports = {};\n');
    const during = state('diff', '01').out;
    assert.match(during, /^Step 01 — Add the exporter: 2 files changed between its start and now\n {2}M\tsrc\/a\.js\n {2}A\tsrc\/exporter\.js\nDiff: git diff [0-9a-f]{40} [0-9a-f]{40}\n/);
    assert.match(state('step', '01', 'proven').out, /end snapshot [0-9a-f]{10}/);

    // Step 02 starts with step 01 still uncommitted: its diff holds its own files only.
    assert.equal(state('step', '02', 'in-progress', '--reason', 'one commit for both').code, 0);
    fs.writeFileSync(path.join(root, 'src', 'button.js'), 'module.exports = {};\n');
    const second = state('diff', '02').out;
    assert.match(second, /Step 02 — Wire the button: 1 file changed between its start and now\n {2}A\tsrc\/button\.js\nDiff: /);
    assert.doesNotMatch(second, /exporter/);
    const [, base, head] = second.match(/Diff: git diff (\S+) (\S+)/);
    assert.equal(git(repo, 'diff', '--name-only', base, head), 'src/button.js');
    assert.equal(read().steps[1].base, read().steps[0].head, 'step 02 starts where step 01 was approved');

    // Step 01 stays as its gate approved it, whatever came after.
    assert.match(state('diff', '01').out, /2 files changed between its start and the gate that approved it\n {2}M\tsrc\/a\.js\n {2}A\tsrc\/exporter\.js\n/);
    assert.equal(git(repo, 'diff', '--cached', '--name-only'), '', 'the snapshots staged nothing');
});

test('snapshots follow the step back: restarted from todo it starts over, sent back from proven it keeps its start', () => {
    const { state, read } = gitSetup();
    state('step', '01', 'in-progress');
    const base = read().steps[0].base;
    state('step', '01', 'proven');
    assert.ok(read().steps[0].head);
    state('step', '01', 'in-progress', '--reason', 'changes requested after approval');
    assert.deepEqual([read().steps[0].base, read().steps[0].head], [base, undefined]);
    state('step', '01', 'todo', '--reason', 're-planned');
    assert.equal(read().steps[0].base, undefined);
    assert.match(state('log', 'a note').out, /\[ok\]/);
    assert.equal(read().steps[0].base, undefined);
});

test('outside git a step starts without a snapshot, and diff points to the uncommitted work', () => {
    const { state, read } = setup();
    state('add-step', '01', 'One');
    assert.match(state('step', '01', 'in-progress').out, /no start snapshot: not a git work tree/);
    assert.match(read(), /- \{ id: "01", title: "One", status: in-progress \}/);
    const diff = state('diff', '01');
    assert.equal(diff.code, 0);
    assert.match(diff.out, /\[skip\] step 01 has no start snapshot[^\n]*git status --porcelain/);
    assert.equal(state('diff', '09').code, 1);
    assert.equal(state('diff').code, 1);
});

test('commit at-end: steps stay proven while the next ones are built, and one commit closes them', () => {
    const { state, read } = setup();
    state('add-step', '01', 'One');
    state('add-step', '02', 'Two');
    assert.match(read(), /^commit: per-step$/m);
    assert.equal(state('set', 'commit', 'sometimes').code, 1);
    assert.equal(state('set', 'commit', 'at-end').code, 0);
    assert.match(read(), /^commit: at-end$/m);
    state('phase', 'execute');
    state('step', '01', 'in-progress');
    state('step', '01', 'proven');
    assert.match(state('show').out, /commit: at-end[\s\S]*Next: \/flow:execute AB-1 — build step 02 — Two/);
    const next = state('step', '02', 'in-progress');
    assert.equal(next.code, 0, next.out);
    assert.doesNotMatch(read(), /step 02: todo → in-progress:/, 'no reason is logged for what the ticket allows');
    state('step', '02', 'proven');
    assert.match(state('show').out, /Next: \/flow:execute AB-1 — commit the ticket's work \(steps 01, 02, proven\), then mark them done/);
    state('step', '01', 'done');
    state('step', '02', 'done');
    assert.match(state('show').out, /Next: \/flow:verify AB-1/);
});

test('per-step stays the default: a proven step waits for its commit, and the error names the ways on', () => {
    const { state } = setup();
    state('add-step', '01', 'One');
    state('add-step', '02', 'Two');
    state('phase', 'execute');
    state('step', '01', 'in-progress');
    state('step', '01', 'proven');
    assert.match(state('show').out, /Next: \/flow:execute AB-1 — commit step 01 — One, then mark it done/);
    assert.match(state('step', '02', 'in-progress').out, /commit it and mark it done first, pass --reason to start step 02 anyway, or commit the whole ticket at the end \(set commit at-end\)/);
    assert.equal(nextMove({ ticket: 'AB-1', phase: 'execute', commit: 'at-end', steps: [{ id: '01', title: 'One', status: 'proven' }] }).why, "commit the ticket's work (step 01, proven), then mark it done");
});

test('normalize adds the commit line to an older state and maps a value the flow does not know', () => {
    const { state, read, dir } = setup();
    const file = path.join(dir, 'state.md');
    fs.writeFileSync(file, read().replace('commit: per-step\n', ''));
    assert.match(state('normalize').out, /\[ok\] state\.md rewritten in the current format/);
    assert.match(read(), /^route: full\ncommit: per-step$/m);
    fs.writeFileSync(file, read().replace('commit: per-step', 'commit: squash'));
    assert.match(state('normalize').out, /unknown commit "squash": pass commit=<per-step\|at-end>/);
    assert.equal(state('normalize', 'commit=at-end').code, 0);
    assert.match(read(), /^commit: at-end$/m);
});

/** Step 01 in progress with a change, and a Proof of commands the runner reads by number. */
function atWork(setup, commands = ['`node -e "process.exit(0)"`', '`node -e "process.exit(1)"` — expect 1']) {
    const spec = path.join(setup.dir, 'steps', '01-exporter.md');
    fs.writeFileSync(spec, fs.readFileSync(spec, 'utf8').replace(/## Proof\n[\s\S]*?\n## Evidence/, `## Proof\n\n${commands.map((c, i) => `${i + 1}. ${c}`).join('\n')}\n\n## Evidence`));
    setup.state('phase', 'execute');
    setup.state('step', '01', 'in-progress');
    fs.appendFileSync(path.join(setup.root, 'src', 'a.js'), 'const exporter = 2;\n');
    const prove = (...args) => run('run_proof.js', ['AB-1', '01', '--root', setup.root, ...(args.length ? args : ['--proof', 'all'])]);
    const commit = () => {
        git(setup.repo, 'add', '--', 'src');
        git(setup.repo, '-c', 'user.name=fixture', '-c', 'user.email=fixture@example.com', 'commit', '-q', '-m', 'step 01');
    };
    return { spec, prove, commit };
}

test('a gate that waits on the approval alone is recorded with the code it showed, once the proofs stand on it', () => {
    const s = gitSetup();
    const { prove } = atWork(s);
    const early = s.state('gate', '01', 'ready');
    assert.equal(early.code, 1);
    assert.match(early.out, /step 01's proofs do not stand on the code as it is: proof 1 has no run; proof 2 has no run\. Run them through the runner \(--proof all\)/);
    assert.equal(s.read().steps[0].gate, undefined);
    assert.match(s.state('show').out, /Next: \/flow:execute AB-1 — continue step 01 — Add the exporter \(in progress\)/);

    assert.equal(prove().code, 0);
    const ready = s.state('gate', '01', 'ready');
    assert.match(ready.out, /\[ok\] step 01: its gate waits on the approval alone \(tree [0-9a-f]{10}\)/);
    assert.match(ready.out, /01 in-progress Add the exporter {2}<- current · at its gate\n/);
    assert.match(ready.out, /Next: \/flow:execute AB-1 — approve step 01 — Add the exporter and build step 02 — Wire the button: its gate waits on your approval alone; commit it first; `\/flow:execute AB-1 01` shows the gate again/);
    assert.match(s.read().steps[0].gate, /^[0-9a-f]{40}$/);
    assert.match(fs.readFileSync(path.join(s.dir, 'state.md'), 'utf8'), /Next: run `\/flow:execute AB-1` to approve step 01 — Add the exporter and build step 02[\s\S]*— step 01: at its gate, waiting on the approval alone \(tree [0-9a-f]{10}\)\n$/);
    assert.match(s.state('gate', '01', 'ready').out, /\[skip\] step 01's gate is already recorded on this code/);
    assert.equal(JSON.parse(s.state('show', '--json').out).next.why.startsWith('approve step 01'), true);

    // The code changes after the gate: the mark stays on disk, and reads as a step to continue.
    fs.appendFileSync(path.join(s.root, 'src', 'a.js'), '// one more line\n');
    assert.match(s.state('show').out, /<- current · gate shown on earlier code\n[\s\S]*Next: \/flow:execute AB-1 — continue step 01 — Add the exporter \(in progress; the code changed since its gate was shown\)/);
    const moved = s.state('gate', '01', 'approve');
    assert.equal(moved.code, 1);
    assert.match(moved.out, /the code changed since step 01's gate was shown \(1 file: src\/a\.js\): the step stays open/);
    assert.equal(s.read().steps[0].status, 'in-progress');

    assert.match(s.state('gate', '01', 'pending', '--note', 'the developer asked for a rename').out, /\[ok\] step 01: the mark is off/);
    assert.equal(s.read().steps[0].gate, undefined);
    assert.match(s.state('gate', '01', 'pending').out, /\[skip\]/);
    assert.match(s.state('gate', '01', 'approve').out, /step 01's gate is not recorded as waiting on the approval alone/);
    assert.equal(s.state('gate', '01', 'maybe').code, 1);
    assert.equal(s.state('gate', '02', 'ready').code, 1, 'a step that has not started has no gate');
});

test('the next /flow:execute approves a step at its gate, and it is done when its change is committed', () => {
    const s = gitSetup();
    const { spec, prove, commit } = atWork(s);
    prove();
    s.state('gate', '01', 'ready');
    const tree = s.read().steps[0].gate;
    commit();
    assert.match(s.state('show').out, /Next: \/flow:execute AB-1 — approve step 01/, 'a commit leaves the working tree as the gate showed it');

    const approved = s.state('gate', '01', 'approve');
    assert.equal(approved.code, 0, approved.out);
    assert.match(approved.out, /\[ok\] step 01: approved \(in-progress → proven\), and done: its change is in the commit checked out \(01-exporter\.md Status synced\)/);
    assert.match(approved.out, /Next: \/flow:execute AB-1 — build step 02 — Wire the button/);
    const step = s.read().steps[0];
    assert.deepEqual([step.status, step.head, step.gate], ['done', tree, undefined]);
    assert.equal(s.read().current_step, null);
    assert.match(fs.readFileSync(spec, 'utf8'), /^- Status: done <!--/m);
    assert.match(fs.readFileSync(path.join(s.dir, 'state.md'), 'utf8'), /— step 01: in-progress → proven: approved by the developer's next \/flow:execute, on the code its gate showed\n- \S+ — step 01: proven → done: its change is in the commit checked out\n$/);
    assert.equal(s.state('step', '02', 'in-progress').code, 0);
});

test('approved before its commit, a step stays proven and names what is not committed; done --if-committed follows the commit', () => {
    const s = gitSetup();
    const { prove, commit } = atWork(s);
    prove();
    s.state('gate', '01', 'ready');
    const approved = s.state('gate', '01', 'approve');
    assert.match(approved.out, /\[ok\] step 01: approved \(in-progress → proven\); not committed yet: 1 file of its change differs from the commit checked out \(src\/a\.js\), so it is done once the developer commits it/);
    assert.match(approved.out, /Next: \/flow:execute AB-1 — commit step 01 — Add the exporter, then mark it done/);
    assert.equal(s.read().steps[0].status, 'proven');
    assert.match(s.state('step', '02', 'in-progress').out, /step 01 is proven but not done/);

    const early = s.state('step', '01', 'done', '--if-committed');
    assert.equal(early.code, 1);
    assert.match(early.out, /step 01 is not committed: 1 file of its change differs from the commit checked out \(src\/a\.js\)/);
    commit();
    // Work of a later step, uncommitted, is not this step's.
    fs.writeFileSync(path.join(s.root, 'src', 'button.js'), 'module.exports = {};\n');
    assert.equal(s.state('step', '01', 'done', '--if-committed').code, 0);
    assert.match(fs.readFileSync(path.join(s.dir, 'state.md'), 'utf8'), /— step 01: proven → done: its change is in the commit checked out\n$/);
});

test('on a ticket committed at the end, the approval leaves the step proven and the next one free to start', () => {
    const s = gitSetup();
    s.state('set', 'commit', 'at-end');
    const { prove } = atWork(s);
    prove();
    assert.match(s.state('gate', '01', 'ready').out, /approve step 01 — Add the exporter and build step 02 — Wire the button: its gate waits on your approval alone; `\/flow:execute AB-1 01` shows the gate again/);
    const approved = s.state('gate', '01', 'approve');
    assert.match(approved.out, /\[ok\] step 01: approved \(in-progress → proven\) \(01-exporter\.md Status synced\)/);
    assert.equal(s.read().steps[0].status, 'proven');
    assert.equal(s.state('step', '02', 'in-progress').code, 0);
});

test('a proof that failed, ran on other code or ran only before the change keeps the gate from being recorded', () => {
    const failing = gitSetup();
    atWork(failing, ['`node -e "process.exit(3)"`']).prove();
    assert.match(failing.state('gate', '01', 'ready').out, /proof 1 did not pass in its last run \(\S+Z\)/);

    const stale = gitSetup();
    const work = atWork(stale, ['`node -e "process.exit(0)"`', '`node -e "process.exit(0)"`']);
    work.prove();
    fs.appendFileSync(path.join(stale.root, 'src', 'a.js'), '// a late fix\n');
    work.prove('--proof', '2');
    assert.match(stale.state('gate', '01', 'ready').out, /do not stand on the code as it is: proof 1 last ran on other code than the code here now \(\S+Z\)\. Run them/);
    work.prove();
    assert.equal(stale.state('gate', '01', 'ready').code, 0);
    // A run that fails after the mark holds the approval back.
    const spec = fs.readFileSync(work.spec, 'utf8');
    fs.writeFileSync(work.spec, spec.replace('1. `node -e "process.exit(0)"`', '1. `node -e "process.exit(4)"`'));
    work.prove('--proof', '1');
    assert.match(stale.state('gate', '01', 'approve').out, /proof 1 did not pass in its last run/);
    assert.equal(stale.read().steps[0].status, 'in-progress');

    const red = gitSetup();
    const before = atWork(red, ['`node -e "process.exit(1)"` — red first']);
    before.prove('--red', '--proof', 'all');
    assert.match(red.state('gate', '01', 'ready').out, /proof 1 has no run/);
});

test('outside git the gate is not recorded, and a mark does not outlive the step being in progress', () => {
    const plain = setup();
    plain.state('add-step', '01', 'One');
    plain.state('step', '01', 'in-progress');
    const none = plain.state('gate', '01', 'ready');
    assert.equal(none.code, 0);
    assert.match(none.out, /\[skip\] step 01's gate is not recorded: the working tree could not be read through git, so its approval is given in the session/);

    const s = gitSetup();
    atWork(s).prove();
    s.state('gate', '01', 'ready');
    s.state('step', '01', 'proven');
    assert.equal(s.read().steps[0].gate, undefined, 'approved in the session: the mark goes');
    s.state('step', '01', 'in-progress', '--reason', 'changes requested after approval');
    assert.equal(s.read().steps[0].gate, undefined);
});

test('the next move of a step at its gate: the approval, with the commit first on a ticket committed step by step', () => {
    const steps = [{ id: '01', title: 'One', status: 'in-progress', gate: 'a'.repeat(40) }, { id: '02', title: 'Two', status: 'todo' }];
    const next = (extra = {}, now = {}) => nextMove({ ticket: 'AB-1', phase: 'execute', steps, ...extra }, now);
    assert.equal(next().why, 'approve step 01 — One and build step 02 — Two: its gate waits on your approval alone; commit it first; `/flow:execute AB-1 01` shows the gate again');
    assert.equal(next({ commit: 'at-end' }).why, 'approve step 01 — One and build step 02 — Two: its gate waits on your approval alone; `/flow:execute AB-1 01` shows the gate again');
    assert.equal(next({ steps: steps.slice(0, 1) }).why, 'approve step 01 — One: its gate waits on your approval alone; commit it first; `/flow:execute AB-1 01` shows the gate again');
    assert.equal(next({}, { gateMoved: true }).why, 'continue step 01 — One (in progress; the code changed since its gate was shown)');
    assert.equal(next({}, { gateMoved: true }).skill, '/flow:execute');
});
