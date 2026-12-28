'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { run, gitProject } = require('./helpers');
const { citations, criteria, criteriaRows, proofNumbers } = require('../scripts/check_plan');

const STEP = (n, title, extra = {}) => `# Step ${n} — ${title}

- Status: todo
- Executor: ${extra.executor ?? 'delegate'}
- Spec: ${extra.spec ?? `Add \`${title}\` beside \`a\` in \`src/a.js\`.`}

## Changes

${extra.changes ?? '- `src/a.js:1`: add the function, exported the same way.'}

## Proof

${extra.proof ?? '1. `node --test test/a.test.js` — red first\n2. `node scripts/lint.js`'}

## Evidence

## Gate
`;

const PLAN = (rows) => `# Plan — AB-1

## Approach

One helper per step, beside \`a\` (\`src/a.js:1\`).

## Steps

1. \`steps/01-exporter.md\`: the exporter (criterion 1). delegate
2. \`steps/02-button.md\`: the button (criteria 2 and 3). delegate

## Decided without asking

## Criteria and proof

| # | Criterion | Level | Step | Proof |
|---|-----------|-------|------|-------|
${rows.join('\n')}

## Proof strategy

Each step: its test file, red first, and the lint.

## Evidence
`;

const ROWS = [
    '| 1 | The export holds every row | test | 01 | proof 1 |',
    '| 2 | The button starts the export | runtime | 02 | proofs 1 (click) and 2 (lint) |',
    '| 3 | Exports over 10 MB are streamed | gap | — | no fixture that large; the developer accepted it |',
];

/** A planned ticket whose plan agrees with the disk; `edit` changes files before the check. */
function planned() {
    const p = gitProject('AB-1');
    const state = (...args) => run('state.js', ['AB-1', '--root', p.root, ...args]);
    const write = (name, text) => fs.writeFileSync(path.join(p.dir, name), text);
    const read = (name) => fs.readFileSync(path.join(p.dir, name), 'utf8');
    write('understanding.md', read('understanding.md').replace('- [ ]\n', '- [ ] 1. The export holds every row.\n- [ ] 2. The button starts the export.\n      Even with no row selected.\n- [ ] 3. Exports over 10 MB are streamed.\n'));
    write('plan.md', PLAN(ROWS));
    write('steps/01-exporter.md', STEP(1, 'exporter'));
    write('steps/02-button.md', STEP(2, 'button'));
    state('phase', 'plan');
    state('set', 'proof_definition', 'node --test <file>');
    state('add-step', '01', 'Add the exporter');
    state('add-step', '02', 'Wire the button');
    run('run_proof.js', ['AB-1', 'plan', '--root', p.root, '--label', 'baseline: lint', '--cmd', 'node -e "process.exit(0)"']);
    const check = (...args) => run('check_plan.js', ['AB-1', '--root', p.root, ...args]);
    return { ...p, state, write, read, check };
}

test('a plan that agrees with the disk has nothing to report, and the check says what it did not read', () => {
    const { check } = planned();
    const clean = check();
    assert.equal(clean.code, 0, clean.out);
    assert.match(clean.out, /^Plan check — AB-1: 2 steps, 4 proof commands, 3 criteria, 3 table rows, 1 baseline run\n\nNothing found: the specs, the citations and the criteria table agree with the disk\.\nNot read here: whether a cited line says what the plan says it does/);
    const json = JSON.parse(check('--json').out);
    assert.deepEqual(json.findings, []);
    assert.equal(json.counts.proofs, 4);
});

test('a cited line the file does not have, and a cited file the project does not have, are findings', () => {
    const { check, write, read, root } = planned();
    fs.mkdirSync(path.join(root, 'src', 'reports'));
    fs.writeFileSync(path.join(root, 'src', 'reports', 'daily.js'), 'one\ntwo\nthree\n');
    write('steps/01-exporter.md', STEP(1, 'exporter', { changes: '- `src/a.js:40-42`: add the function.\n- follow `daily.js:2,3` and `src/reports/daily.js:9`\n- as `src/gone.js:3` does' }));
    write('decisions.md', `${read('decisions.md')}\n## D1\n\nBeside \`a\` (\`src/a.js:1\`), not in \`lib/old.ts:120\`. The server listens on http://localhost.dev:8080 at 12:30.\n`);
    write('plan.md', read('plan.md').replace('## Proof strategy', '## Review\n\n- [wrong] the plan cited `src/nowhere.js:5`: corrected\n\n## Proof strategy'));
    const out = check();
    assert.equal(out.code, 1);
    assert.match(out.out, /\[finding\] steps\/01-exporter\.md: cites `src\/a\.js:40-42`, and `src\/a\.js` has 1 line\n/);
    assert.match(out.out, /\[finding\] steps\/01-exporter\.md: cites `src\/reports\/daily\.js:9`, and `src\/reports\/daily\.js` has 3 lines\n/);
    assert.match(out.out, /\[finding\] steps\/01-exporter\.md: cites `src\/gone\.js:3`, and the project has no file `src\/gone\.js`\n/);
    assert.match(out.out, /\[finding\] decisions\.md: cites `lib\/old\.ts:120`, and the project has no file `lib\/old\.ts`\n/);
    assert.doesNotMatch(out.out, /daily\.js:2,3|localhost|12:30/, 'a short name that one file ends with is read there; a host and a time are not citations');
    assert.doesNotMatch(out.out, /nowhere\.js/, 'what a review recorded in the plan is not the plan citing it');
    assert.match(out.out, /\n4 findings: each one is a fact about the disk/);
});

test('the criteria table: a criterion without a row, a proof its step does not hold, a level the flow does not know, a gap without a reason', () => {
    const { check, write } = planned();
    write('plan.md', PLAN([
        '| 1 | The export holds every row | test | 01 | proof 3 |',
        '| 2 | The button starts the export | checked | 02 | proof 1 |',
        '| 4 | Something else | test | 05 | proof 1 |',
        '| 5 | Streamed | gap | — | — |',
        '| 6 | Slow run | runtime | — | `node --test test/*.test.js` at verify |',
        '| 7 | Looked at | manual | 02 | the developer opens the page |',
        '| 8 | Unproven | test | 02 | |',
    ]));
    const out = check().out;
    assert.match(out, /Criteria and proof: criterion 3 of understanding\.md has no row \("Exports over 10 MB are streamed\."\)/);
    assert.match(out, /row 1 names proof 3 of step 01, which holds 2/);
    assert.match(out, /row 2 has the level "checked": one of runtime, test, construction, manual, gap/);
    assert.match(out, /row 4 names step 05, which has no spec/);
    assert.match(out, /row 5 is a gap without its reason/);
    assert.match(out, /row 8 names no proof/);
    assert.doesNotMatch(out, /row 6|row 7/, 'a run no step holds is written out, and a manual check needs no command');
});

test('steps and specs: a step without a spec, a spec without a step, and a spec that cannot be built or proven as written', () => {
    const { check, write, state, dir } = planned();
    state('add-step', '03', 'Add the link');
    write('steps/04-orphan.md', STEP(4, 'orphan'));
    write('steps/02-button.md', STEP(2, 'button', { executor: 'sonnet', proof: 'Run the tests and look at the page.' }));
    write('steps/01-exporter.md', fs.readFileSync(path.join(dir, 'steps', '_TEMPLATE.md'), 'utf8'));
    const out = check().out;
    assert.match(out, /\[finding\] state\.md: step 03 — Add the link has no spec under steps\//);
    assert.match(out, /\[finding\] steps\/04-orphan\.md: step 04 is not in state\.md/);
    assert.match(out, /\[finding\] steps\/02-button\.md: its Executor is "sonnet": one of delegate, delegate-light, inline/);
    assert.match(out, /\[finding\] steps\/02-button\.md: its Proof holds no command the runner reads/);
    assert.match(out, /\[finding\] steps\/01-exporter\.md: its Executor line is empty/);
    assert.match(out, /\[finding\] steps\/01-exporter\.md: its Spec line is empty/);
    assert.match(out, /\[finding\] steps\/01-exporter\.md: its Changes section is empty/);
    assert.match(out, /\[finding\] steps\/01-exporter\.md: its Proof section is empty/);
});

test('no baseline run and no proof definition are findings; a ticket without a plan is an error', () => {
    const p = gitProject('AB-1');
    const check = () => run('check_plan.js', ['AB-1', '--root', p.root]);
    fs.writeFileSync(path.join(p.dir, 'steps', '01-exporter.md'), STEP(1, 'exporter'));
    run('state.js', ['AB-1', '--root', p.root, 'add-step', '01', 'Add the exporter']);
    const out = check().out;
    assert.match(out, /\[finding\] state\.md: proof_definition is not set/);
    assert.match(out, /\[finding\] plan\.md: records no baseline run/);
    fs.rmSync(path.join(p.dir, 'plan.md'));
    assert.match(check().out, /\[error\] [^\n]*plan\.md not found: there is no plan to check yet/);
    assert.equal(run('check_plan.js', []).code, 1);
});

test('what the readers take from the record', () => {
    assert.deepEqual(citations('see `src/a.js:4-6`, daily.js:10,22 and README.md:41–69; not v1.2 or 10:30 or https://x.io:443').map((c) => [c.file, c.last]), [['src/a.js', 6], ['daily.js', 22], ['README.md', 69]]);
    assert.deepEqual(criteria('## Acceptance criteria\n\n<!-- note -->\n- [ ] 1. One.\n      more\n- [x] AC 2: Two.\n- [ ]\n\n## Design\n- [ ] 9. no\n').map((c) => c.n), [1, 2]);
    assert.deepEqual(criteria('## Acceptance criteria\n\n- [ ] Plain one\n- [ ] Plain two\n').map((c) => c.n), [null, null]);
    assert.deepEqual(proofNumbers('proofs 2 (CSV) and 3 (table)'), [2, 3]);
    assert.deepEqual(proofNumbers('proof 1'), [1]);
    assert.deepEqual(proofNumbers('`node --test test/*.test.js` at verify'), []);
    assert.equal(criteriaRows('## Criteria and proof\n\n| # | Criterion | Level | Step | Proof |\n|---|---|---|---|---|\n| AC 1 | x | Test | 01 | proof 1 |\n')[0].n, 1);
    assert.equal(criteriaRows('# Plan\n'), null);
});
