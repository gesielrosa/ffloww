'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { proofs } = require('../scripts/lib/proofs');
const { STEP_TEMPLATE } = require('../scripts/init_spec');

const read = (proof) => proofs(`# Step 1 — x\n\n- Status: todo\n\n## Changes\n\n- \`src/a.js\`\n\n## Proof\n\n${proof}\n\n## Evidence\n\n### Run 2026-01-01T00:00:00Z\n\n- Command: \`not a proof\`\n\n## Gate\n`);
const short = (list) => list.map((p) => [p.n, p.cmd, p.red, p.expect]);

test('a list item that starts with its command in backticks is a proof, with its marks beside it', () => {
    const list = read([
        '1. `node --test test/title.test.js` — red first',
        '2. `grep -rn legacyExport src/` — expect 1',
        '- [ ] `npm run lint` (the house rules)',
        '- `node bin/x.js list | grep -x \'Total: \\$6.00\'` (red first, passes on exit code 0)',
    ].join('\n'));
    assert.deepEqual(short(list), [
        [1, 'node --test test/title.test.js', true, null],
        [2, 'grep -rn legacyExport src/', false, 1],
        [3, 'npm run lint', false, null],
        [4, "node bin/x.js list | grep -x 'Total: \\$6.00'", true, null],
    ]);
});

test('a command keeps every character the spec gives it', () => {
    const cmd = `printf '%s\\n' "$HOME" \\$5 'a "b" c' | grep -E '^\\$[0-9]+\\.[0-9]{2} +#'`;
    assert.equal(read(`- \`${cmd}\``)[0].cmd, cmd);
    assert.equal(read(`\`\`\`bash\n${cmd}\n\`\`\``)[0].cmd, cmd);
    assert.equal(read('- `` echo `date` `` — expect 3')[0].cmd, 'echo `date`', 'a span fenced with two backticks holds one');
});

test('a code block holds one command per line, with marks in a trailing comment', () => {
    const list = read([
        '```bash',
        '# the new tests',
        'node --test test/fees.test.js   # red first',
        '$ node bin/x.js report --today 2026-11-16 | grep -c "#1"   # red first, expect 1',
        '',
        'node bin/x.js export \\',
        '  --format csv   # the guard',
        'npm test',
        '```',
    ].join('\n'));
    assert.deepEqual(short(list), [
        [1, 'node --test test/fees.test.js', true, null],
        [2, 'node bin/x.js report --today 2026-11-16 | grep -c "#1"', true, 1],
        [3, 'node bin/x.js export --format csv', false, null],
        [4, 'npm test', false, null],
    ]);
});

test('what is not a command is left out: notes, sub-items, prose, comments, other sections', () => {
    const list = read([
        '<!-- one command per line: `not this` -->',
        'Each exits non-zero when `fee` is missing.',
        '- a screenshot of the dialog, saved to `assets/dialog.png`',
        '- `node --test test/a.test.js`',
        '  - covers `toTitle("")`, which has to stay red first',
        '    until the code exists',
        '- `node --test` (expect 12 tests; fails with exit code 2 on a syntax error)',
    ].join('\n'));
    assert.deepEqual(short(list), [[1, 'node --test test/a.test.js', false, null], [2, 'node --test', false, null]]);
    assert.deepEqual(proofs(STEP_TEMPLATE), [], 'the template holds none');
    assert.deepEqual(proofs('# Step\n\n## Changes\n\n- `a`\n'), [], 'nor does a spec without the section');
});

test('a list item over a code block marks the commands in it', () => {
    const list = read(['1. The new tests, red first:', '   ```bash', '   node --test test/a.test.js', '   ```', '2. `npm run lint`'].join('\n'));
    assert.deepEqual(short(list), [[1, 'node --test test/a.test.js', true, null], [2, 'npm run lint', false, null]]);
});

test('the exit code that passes is read in the ways a plan writes it', () => {
    const expect = (beside) => read(`- \`cmd\` ${beside}`)[0].expect;
    for (const beside of ['— expect 1', '(expects exit code 1)', '--expect 1', '(passes on exit code 1)', 'passes with 1', '— exit code 1 passes', '— expected: 1', '— expect 1 when nothing matches']) {
        assert.equal(expect(beside), 1, beside);
    }
    for (const beside of ['', '(exit code 0)', '— expect 0', '(expect 3 tests)', 'fails with exit code 2', 'unexpected 1', '— expect 300']) {
        assert.equal(expect(beside), null, beside);
    }
});
