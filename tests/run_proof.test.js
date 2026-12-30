'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { run, project, git, gitProject } = require('./helpers');
const { runEntries } = require('../scripts/lib/markdown');

test('records an entry before Gate, with exit code and log, never grading', () => {
    const { root, dir } = project('AB-1', [['02', 'export']]);
    const result = run('run_proof.js', ['AB-1', '02', '--root', root, '--cmd', 'echo hello; exit 3']);
    assert.equal(result.code, 0);
    assert.match(result.out, /Exit code: 3/);
    const spec = fs.readFileSync(path.join(dir, 'steps', '02-export.md'), 'utf8');
    assert.match(spec, /### Run \S+Z\n\n- Command: `echo hello; exit 3`\n- Exit code: 3\n[\s\S]*hello\n```\n\n## Gate/);
    const [entry] = runEntries(spec);
    const log = entry.match(/- Log: `(evidence\/[^`]+)`/)[1];
    assert.match(fs.readFileSync(path.join(dir, log), 'utf8'), /# exit code: 3/);
});

test('output with headings, fences and colors stays inside one entry', () => {
    const { root, dir } = project('AB-1', [['01', 'x']]);
    run('run_proof.js', ['AB-1', '01', '--root', root, '--cmd', "printf '\\033[31mRED\\033[0m\\n## not a heading\\n```\\n'"]);
    run('run_proof.js', ['AB-1', '01', '--root', root, '--cmd', 'echo second']);
    const spec = fs.readFileSync(path.join(dir, 'steps', '01-x.md'), 'utf8');
    const entries = runEntries(spec);
    assert.equal(entries.length, 2);
    assert.match(entries[0], /^RED$/m);
    assert.doesNotMatch(entries[0], /\u001b/);
    assert.match(entries[1], /second/);
    assert.ok(spec.indexOf(entries[1]) < spec.indexOf('## Gate'));
});

test('the ticket target writes verification.md with a label', () => {
    const { root, dir } = project();
    run('run_proof.js', ['AB-1', 'ticket', '--root', root, '--label', 'AC 1: exports', '--cmd', 'echo ok']);
    const text = fs.readFileSync(path.join(dir, 'verification.md'), 'utf8');
    assert.match(text, /### Run \S+Z — AC 1: exports/);
});

test('two runs in the same second keep separate logs', () => {
    const { root, dir } = project('AB-1', [['01', 'x']]);
    run('run_proof.js', ['AB-1', '01', '--root', root, '--cmd', 'true']);
    run('run_proof.js', ['AB-1', '01', '--root', root, '--cmd', 'true']);
    assert.equal(fs.readdirSync(path.join(dir, 'evidence')).length, 2);
});

test('bad input exits 1', () => {
    const { root } = project();
    assert.equal(run('run_proof.js', ['AB-1', '99', '--root', root, '--cmd', 'true']).code, 1);
    assert.equal(run('run_proof.js', ['AB-1', '01', '--root', root]).code, 1);
});

test('secrets are masked in the entry, the log and the console before anything is written', () => {
    const { root, dir } = project('AB-1', [['01', 'x']]);
    const env = { ...process.env, DEPLOY_TOKEN: 'tok-1234567890abcdef' };
    const cmd = 'echo "Authorization: Bearer abc123secretvalue"; echo "$DEPLOY_TOKEN"; echo password=hunter2hunter';
    const result = run('run_proof.js', ['AB-1', '01', '--root', root, '--cmd', cmd], { env });
    const spec = fs.readFileSync(path.join(dir, 'steps', '01-x.md'), 'utf8');
    const [entry] = runEntries(spec);
    const log = fs.readFileSync(path.join(dir, entry.match(/- Log: `(evidence\/[^`]+)`/)[1]), 'utf8');
    for (const text of [entry, log, result.out]) {
        assert.doesNotMatch(text, /abc123secretvalue|tok-1234567890abcdef|hunter2hunter/);
    }
    assert.match(entry, /Authorization: Bearer \[REDACTED\]/);
    assert.match(entry, /^\[REDACTED:DEPLOY_TOKEN\]$/m);
    assert.match(entry, /- Redacted: 5 secrets/);
    assert.match(result.out, /Redacted: {2}5 secrets/);
});

test('references to secrets and ordinary output stay as they are', () => {
    const { root, dir } = project('AB-1', [['01', 'x']]);
    const cmd = 'echo "Authorization: Bearer $API_TOKEN"; echo "Tests: 12 passed, tokens: 1200"';
    run('run_proof.js', ['AB-1', '01', '--root', root, '--cmd', cmd], { env: { ...process.env, API_TOKEN: '' } });
    const [entry] = runEntries(fs.readFileSync(path.join(dir, 'steps', '01-x.md'), 'utf8'));
    assert.match(entry, /- Command: `echo "Authorization: Bearer \$API_TOKEN"; echo "Tests: 12 passed, tokens: 1200"`/);
    assert.match(entry, /^Tests: 12 passed, tokens: 1200$/m);
    assert.doesNotMatch(entry, /Redacted/);
});

test("a chained or piped command is noted, since its exit code is the last part's", () => {
    const { root, dir } = project('AB-1', [['01', 'x']]);
    const piped = run('run_proof.js', ['AB-1', '01', '--root', root, '--cmd', 'false | true']);
    assert.match(piped.out, /Exit code: 0\n {3}Note: {6}the exit code is the last part's \(the command chains with "\|"\)/);
    run('run_proof.js', ['AB-1', '01', '--root', root, '--cmd', "true && echo 'a; b | c'"]);
    const [first, second] = runEntries(fs.readFileSync(path.join(dir, 'steps', '01-x.md'), 'utf8'));
    assert.match(first, /- Exit code: 0\n- Note: the exit code is the last part's/);
    assert.doesNotMatch(second, /- Note:/);
});

const entriesOf = (dir, file) => runEntries(fs.readFileSync(path.join(dir, file), 'utf8'));

test('--expect records the exit code that passes and whether it was met', () => {
    const { root, dir } = project('AB-1', [['01', 'x']]);
    fs.mkdirSync(path.join(root, 'src'));
    fs.writeFileSync(path.join(root, 'src', 'a.js'), 'const legacyExport = 1;\n');
    const miss = run('run_proof.js', ['AB-1', '01', '--root', root, '--expect', '1', '--cmd', 'grep -rn nothingHere src/']);
    assert.match(miss.out, /Exit code: 1\n {3}Expected: {2}exit code 1 \(met\)/);
    run('run_proof.js', ['AB-1', '01', '--root', root, '--expect', '1', '--cmd', 'grep -rn legacyExport no-such-dir/']);
    const [met, unmet] = entriesOf(dir, 'steps/01-x.md');
    assert.match(met, /- Exit code: 1\n- Expected: exit code 1 \(met\)\n- Duration/);
    assert.match(unmet, /- Exit code: 2\n- Expected: exit code 1 \(not met\)\n- Note: the exit code is not the expected one/);
    assert.equal(run('run_proof.js', ['AB-1', '01', '--root', root, '--expect', 'one', '--cmd', 'true']).code, 1);
    assert.equal(run('run_proof.js', ['AB-1', '01', '--root', root, '--expect', '300', '--cmd', 'true']).code, 1);
});

test('a red run has to fail: one that passes is noted as a proof that cannot fail', () => {
    const { root, dir } = project('AB-1', [['01', 'x']]);
    run('run_proof.js', ['AB-1', '01', '--root', root, '--red', '--cmd', 'exit 1']);
    const passing = run('run_proof.js', ['AB-1', '01', '--root', root, '--red', '--label', 'AC 2', '--cmd', 'true']);
    assert.match(passing.out, /Note: {6}the proof already passes without the change, so it cannot fail on it/);
    run('run_proof.js', ['AB-1', '01', '--root', root, '--red', '--expect', '1', '--cmd', 'true']);
    const [red, green, found] = entriesOf(dir, 'steps/01-x.md');
    assert.match(red, /^### Run \S+Z — red: before the change\n\n- Command: `exit 1`\n- Exit code: 1\n- Expected: a non-zero exit code, before the change \(met\)\n- Duration/);
    assert.match(green, /^### Run \S+Z — red: before the change — AC 2\n/);
    assert.match(green, /- Expected: a non-zero exit code, before the change \(not met\)\n- Note: the proof already passes without the change/);
    assert.match(found, /- Exit code: 0\n- Expected: an exit code other than 1, before the change \(met\)\n- Duration/);
});

test('a negated command and a command the shell did not find are noted', () => {
    const { root, dir } = project('AB-1', [['01', 'x']]);
    const negated = run('run_proof.js', ['AB-1', '01', '--root', root, '--cmd', '! no_such_tool_xyz pattern src/']);
    assert.match(negated.out, /Exit code: 0\n {3}Note: {6}the command is negated with "!"[^\n]*; run the plain command with --expect <code>\n {3}Note: {6}the output shows a command the shell did not find/);
    run('run_proof.js', ['AB-1', '01', '--root', root, '--cmd', 'no_such_tool_xyz pattern src/']);
    run('run_proof.js', ['AB-1', '01', '--root', root, '--cmd', "echo 'usage: ! is not negation here' && echo 'cli: command not found: foo'"]);
    run('run_proof.js', ['AB-1', '01', '--root', root, '--cmd', 'true && ! false']);
    const [first, missing, plain, inner] = entriesOf(dir, 'steps/01-x.md');
    assert.match(first, /- Note: the command is negated with "!", so it also passes when the command cannot run or reads nothing\n- Note: the output shows a command the shell did not find \("[^"]*no_such_tool_xyz[^"]*"\), so the proof may not have run/);
    assert.match(missing, /- Exit code: 127\n- Note: exit code 127 means the shell did not find a command \("[^"]*no_such_tool_xyz[^"]*"\), so the proof may not have run/);
    assert.doesNotMatch(plain, /- Note:/, 'a plain command that exits 0 ran, whatever its output says');
    assert.match(inner, /- Note: the command is negated with "!"/);
});

test('the plan target records baseline runs in plan.md', () => {
    const { root, dir } = project();
    const result = run('run_proof.js', ['AB-1', 'plan', '--root', root, '--label', 'baseline: lint', '--cmd', 'echo linted']);
    assert.match(result.out, /Evidence recorded in \.specs[\\/]AB-1[\\/]plan\.md/);
    const text = fs.readFileSync(path.join(dir, 'plan.md'), 'utf8');
    assert.match(text, /## Evidence\n[\s\S]*### Run \S+Z — baseline: lint\n\n- Command: `echo linted`\n- Exit code: 0/);
    assert.match(text, /- Log: `evidence\/plan-\d{8}-\d{6}\.log`/);
});

/** A step spec whose Proof holds these lines. */
function stepWith(proof, id = '01', slug = 'x') {
    const p = project('AB-1', [[id, slug]]);
    const file = path.join(p.dir, 'steps', `${id}-${slug}.md`);
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('\n## Evidence', `\n${proof.join('\n')}\n\n## Evidence`));
    return { ...p, file, step: `steps/${id}-${slug}.md` };
}

test('--proof runs the command the step spec holds, character for character', () => {
    // What a shell does to a copy: inside double quotes, $6 is a parameter and the backslash goes.
    const cmd = `printf 'Fees collected: $6.00\\n' | grep -x 'Fees collected: \\$6.00'`;
    const { root, dir, step } = stepWith([`1. \`${cmd}\``, '2. `echo guard`']);
    const result = run('run_proof.js', ['AB-1', '01', '--root', root, '--proof', '1']);
    assert.match(result.out, /Exit code: 0\n {3}Note: [^\n]*\n {3}Proof: {5}1, from steps\/01-x\.md\n/);
    const [entry] = entriesOf(dir, step);
    assert.ok(entry.includes(`- Command: \`${cmd}\`\n- Exit code: 0\n- Note: the exit code is the last part's (the command chains with "|")\n- Proof: 1, from steps/01-x.md\n- Duration: `), entry);
    assert.match(entry, /^Fees collected: \$6\.00$/m);
});

test('--proof takes the exit code that passes from the spec, and --expect overrides it', () => {
    const { root, dir, step } = stepWith(['- `grep -rn nothingHere steps-none/` — expect 2', '- `exit 3` (passes on exit code 3)']);
    run('run_proof.js', ['AB-1', '01', '--root', root, '--proof', '1']);
    run('run_proof.js', ['AB-1', '01', '--root', root, '--proof', '2']);
    run('run_proof.js', ['AB-1', '01', '--root', root, '--proof', '2', '--expect', '4']);
    const [first, second, third] = entriesOf(dir, step);
    assert.match(first, /- Exit code: 2\n- Expected: exit code 2 \(met\)\n- Proof: 1, from steps\/01-x\.md\n/);
    assert.match(second, /- Exit code: 3\n- Expected: exit code 3 \(met\)/);
    assert.match(third, /- Exit code: 3\n- Expected: exit code 4 \(not met\)/);
});

test('--proof all runs every proof in order, and with --red the ones marked red first', () => {
    const { root, dir, step } = stepWith(['1. `exit 1` — red first', '2. `echo guard`', '3. `echo new && exit 1` — red first']);
    const red = run('run_proof.js', ['AB-1', '01', '--root', root, '--red', '--proof', 'all']);
    assert.match(red.out, /--- 2 proofs of steps\/01-x\.md recorded, before the change ---\n {3}1: exit code 1 — expected a non-zero exit code, before the change \(met\)\n {3}3: exit code 1 — expected/);
    const green = run('run_proof.js', ['AB-1', '01', '--root', root, '--proof', 'all']);
    assert.equal(green.code, 0, 'a failing proof is a result, not an error');
    assert.match(green.out, /--- 3 proofs of steps\/01-x\.md recorded ---\n {3}1: exit code 1\n {3}2: exit code 0\n {3}3: exit code 1\n/);
    const entries = entriesOf(dir, step);
    assert.deepEqual(entries.map((e) => `${e.split('\n')[0].replace(/Run \S+Z/, 'Run')} | ${e.match(/- Proof: (\d)/)[1]}`), [
        '### Run — red: before the change | 1', '### Run — red: before the change | 3', '### Run | 1', '### Run | 2', '### Run | 3',
    ]);
});

test("the ticket target takes a step's proof by <step-id>:<n>, under the criterion's label", () => {
    const { root, dir } = stepWith(['- `echo csv`', '- `echo table`'], '02', 'overdue');
    const result = run('run_proof.js', ['AB-1', 'ticket', '--root', root, '--label', 'AC 3: shows the fee', '--proof', '02:2']);
    assert.match(result.out, /Evidence recorded in \.specs[\\/]AB-1[\\/]verification\.md/);
    const [entry] = entriesOf(dir, 'verification.md');
    assert.match(entry, /^### Run \S+Z — AC 3: shows the fee\n\n- Command: `echo table`\n- Exit code: 0\n- Proof: 2, from steps\/02-overdue\.md\n/);
});

test('--list prints the proofs with their numbers and marks, and runs nothing', () => {
    const { root, dir, step } = stepWith(['```bash', 'node --test test/a.test.js   # red first', 'grep -rn old src/   # expect 1', 'npm run lint', '```']);
    const result = run('run_proof.js', ['AB-1', '01', '--root', root, '--list']);
    assert.equal(result.code, 0);
    assert.match(result.out, /Proofs of steps\/01-x\.md[^\n]*\n {2}1\. node --test test\/a\.test\.js {3}\[red first\]\n {2}2\. grep -rn old src\/ {3}\[expect 1\]\n {2}3\. npm run lint\n$/);
    assert.equal(entriesOf(dir, step).length, 0);
    assert.equal(fs.existsSync(path.join(dir, 'evidence')), false);
});

test('--proof says what it could not find, and runs nothing then', () => {
    const { root, dir, step } = stepWith(['- `echo one`', '- a screenshot saved to `assets/x.png`']);
    const out = (...args) => {
        const result = run('run_proof.js', ['AB-1', ...args, '--root', root]);
        assert.equal(result.code, 1, args.join(' '));
        return result.out;
    };
    assert.match(out('01', '--proof', '2'), /steps\/01-x\.md has 1 proof: --proof takes 1 to 1, or all/);
    assert.match(out('01', '--red', '--proof', 'all'), /no proof of steps\/01-x\.md is marked "red first"/);
    assert.match(out('01', '--proof', '1', '--cmd', 'true'), /use one of them/);
    assert.match(out('ticket', '--proof', '1'), /name the step too: --proof <step-id>:<n>/);
    assert.match(out('ticket', '--proof', '01:all'), /a whole-ticket entry is one proof/);
    assert.match(out('plan', '--proof', '1'), /a baseline runs with --cmd/);
    assert.match(out('07', '--proof', '1'), /no step spec matching 07-\*\.md/);
    fs.writeFileSync(path.join(dir, 'steps', '03-prose.md'), '# Step 3\n\n## Proof\n\nThe suite passes.\n\n## Evidence\n');
    assert.match(out('03', '--proof', 'all'), /no command in the Proof section of steps\/03-prose\.md/);
    assert.equal(entriesOf(dir, step).length, 0);
});

test('--after runs the command of the plan\'s "before:" run again, as recorded', () => {
    const { root, dir } = project();
    fs.writeFileSync(path.join(root, 'report.txt'), 'Member  Days late\n');
    const cmd = `cat report.txt | grep -E '^Member +Days' && echo "cost: \\$5 \`now\`"`;
    run('run_proof.js', ['AB-1', 'plan', '--root', root, '--label', 'baseline: lint', '--cmd', 'echo linted']);
    run('run_proof.js', ['AB-1', 'plan', '--root', root, '--label', 'before: the overdue list', '--cmd', cmd]);
    run('run_proof.js', ['AB-1', 'plan', '--root', root, '--label', 'before: the daily sheet', '--cmd', 'echo daily']);
    fs.writeFileSync(path.join(root, 'report.txt'), 'Member  Days late  Fee\n');

    const result = run('run_proof.js', ['AB-1', 'ticket', '--root', root, '--after', 'all']);
    assert.match(result.out, /--- 2 runs recorded as "after: …" in verification\.md/);
    const [list, sheet] = entriesOf(dir, 'verification.md');
    assert.ok(list.startsWith('### Run ') && list.includes(`Z — after: the overdue list\n\n- Command: \`\`${cmd}\`\`\n- Exit code: 0\n`), list);
    assert.match(list, /^Member {2}Days late {2}Fee$/m);
    assert.match(sheet, /Z — after: the daily sheet\n\n- Command: `echo daily`\n/);
    const before = entriesOf(dir, 'plan.md').find((e) => e.includes('before: the overdue list'));
    assert.match(before, /^Member {2}Days late$/m, 'the before run stays as it was');

    run('run_proof.js', ['AB-1', 'ticket', '--root', root, '--after', 'The Daily Sheet']);
    assert.equal(entriesOf(dir, 'verification.md').length, 3);
    const refused = (...args) => {
        const out = run('run_proof.js', ['AB-1', ...args, '--root', root]);
        assert.equal(out.code, 1, args.join(' '));
        return out.out;
    };
    assert.match(refused('ticket', '--after', 'the screen'), /holds no run labelled "before: the screen"; it holds: "the overdue list", "the daily sheet"/);
    assert.match(refused('01', '--after', 'all'), /its target is ticket/);
    assert.match(refused('ticket', '--after', 'all', '--cmd', 'true'), /goes with no --proof, --cmd or --red/);
    const empty = project('AB-2');
    assert.match(run('run_proof.js', ['AB-2', 'ticket', '--root', empty.root, '--after', 'all']).out, /plan\.md holds no run labelled "before: <what>"/);
});

test('a run whose code git could not record says so, in the entry and on the console, and does not hold a gate', () => {
    const { repo, root, dir } = gitProject('AB-1', [['01', 'x']]);
    const spec = path.join(dir, 'steps', '01-x.md');
    fs.writeFileSync(spec, fs.readFileSync(spec, 'utf8').replace(/## Proof[\s\S]*?(?=\n## Evidence)/, '## Proof\n\n1. `true`\n'));
    // A filter that fails: git refuses to add the file it applies to.
    fs.writeFileSync(path.join(repo, '.gitattributes'), 'src/new.js filter=fixture\n');
    git(repo, 'config', 'filter.fixture.clean', 'false');
    git(repo, 'config', 'filter.fixture.required', 'true');
    fs.writeFileSync(path.join(root, 'src', 'new.js'), 'const c = 3;\n');
    const result = run('run_proof.js', ['AB-1', '01', '--root', root, '--proof', '1']);
    assert.equal(result.code, 0);
    assert.match(result.out, /Tree: {6}not recorded \(git add: [^\n]+\); nothing ties this run to the code/);
    assert.match(fs.readFileSync(spec, 'utf8'), /- Duration: \S+s\n- Tree: not recorded \(git add: [^\n]+\)\n- Log: /);

    const state = (...args) => run('state.js', ['AB-1', ...args, '--root', root]);
    fs.rmSync(path.join(root, 'src', 'new.js'));
    for (const phase of ['understand', 'explore', 'plan', 'execute']) state('phase', phase);
    state('add-step', '01', 'X');
    state('step', '01', 'in-progress');
    assert.match(state('gate', '01', 'ready').out, /proof 1 recorded no code in its last run \(\S+Z\)/);
    fs.writeFileSync(path.join(root, 'src', 'new.js'), 'const c = 3;\n');
    assert.match(state('gate', '01', 'ready').out, /could not be read through git \(git add: [^\n]+\), so its approval is given in the session/);
    assert.match(state('fresh').out, /\[skip\] the working tree could not be read \(git add: [^\n]+\)/);
});
