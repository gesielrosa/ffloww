'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { main } = require('../src/cli/main');

const SAMPLE = path.join(__dirname, '..', 'data', 'sample');
const ON_SAMPLE_DAY = ['--data', SAMPLE, '--today', '2026-11-16'];

function run(...argv) {
  let out = '';
  let err = '';
  const code = main(argv, {
    out: (text) => { out += text; },
    err: (text) => { err += text; },
  });
  return { code, out, err };
}

test('help prints the usage', () => {
  const { code, out } = run('help');
  assert.equal(code, 0);
  assert.match(out, /^Usage:/);
});

test('report overdue lists the late loans of the sample day', () => {
  const { code, out } = run('report', 'overdue', ...ON_SAMPLE_DAY);
  assert.equal(code, 0);
  const lines = out.trimEnd().split('\n');
  assert.equal(lines[0], 'Overdue on 2026-11-16');
  assert.equal(lines.length, 3 + 5);
  assert.match(lines[3], /^Jack Hammer\s+Cement mixer\s+2026-11-04\s+12\s/);
  assert.match(lines[7], /^Mason Jarr\s+Bar clamps, set of 4\s+2026-11-15\s+1\s/);
});

test('report overdue --format csv', () => {
  const { code, out } = run('report', 'overdue', '--format', 'csv', ...ON_SAMPLE_DAY);
  assert.equal(code, 0);
  const lines = out.trimEnd().split('\n');
  assert.equal(lines[0], 'loan,member,item,due,days_late,contact');
  assert.equal(lines[1], 'L-0395,Jack Hammer,Cement mixer,2026-11-04,12,jack.hammer@example.invalid');
  assert.equal(lines[5], 'L-0406,Mason Jarr,"Bar clamps, set of 4",2026-11-15,1,mason.jarr@example.invalid');
});

test('report daily prints the sheet of the sample day', () => {
  const { code, out } = run('report', 'daily', ...ON_SAMPLE_DAY);
  assert.equal(code, 0);
  assert.match(out, /^Riverside Tool Shed: daily sheet for 2026-11-16$/m);
  assert.match(out, /^Fees collected: \$10\.25$/m);
});

test('report daily --format csv lists the returns', () => {
  const { code, out } = run('report', 'daily', '--format', 'csv', ...ON_SAMPLE_DAY);
  assert.equal(code, 0);
  assert.equal(out.split('\n')[0], 'loan,member,item,days_late,fee');
});

test('loans lists what a member has out, and how late', () => {
  const { code, out } = run('loans', '--member', 'M-007', ...ON_SAMPLE_DAY);
  assert.equal(code, 0);
  const lines = out.trimEnd().split('\n');
  assert.equal(lines[0], 'Sandy Paper (M-007)');
  assert.match(lines[2], /^L-0398\s+Hand saw\s+2026-11-09\s+7 days late$/);
  assert.match(lines[3], /^L-0410\s+Spirit level\s+2026-11-19\s+on loan$/);
});

test('loans says so when a member has nothing out', () => {
  const { code, out } = run('loans', '--member', 'M-022', ...ON_SAMPLE_DAY);
  assert.equal(code, 0);
  assert.equal(out, 'Woody Plank (M-022)\nNothing on loan.\n');
});

test('loans needs a member, and one that is in the book', () => {
  assert.equal(run('loans', ...ON_SAMPLE_DAY).code, 2);
  const { code, err } = run('loans', '--member', 'M-999', ...ON_SAMPLE_DAY);
  assert.equal(code, 1);
  assert.match(err, /no member M-999/);
});

test('a report it does not know gets the usage and exit code 2', () => {
  const { code, err } = run('report', 'weekly', ...ON_SAMPLE_DAY);
  assert.equal(code, 2);
  assert.match(err, /unknown report "weekly"/);
});

test('a command it does not know gets the usage and exit code 2', () => {
  const { code, out, err } = run('lend', ...ON_SAMPLE_DAY);
  assert.equal(code, 2);
  assert.equal(out, '');
  assert.match(err, /unknown command "lend"/);
  assert.match(err, /Usage:/);
});

test('--today has to be a day', () => {
  const { code, err } = run('report', 'overdue', '--data', SAMPLE, '--today', 'tomorrow');
  assert.equal(code, 2);
  assert.match(err, /--today takes a day/);
});

test('--format has to be table or csv', () => {
  const { code, err } = run('report', 'overdue', '--format', 'pdf', ...ON_SAMPLE_DAY);
  assert.equal(code, 2);
  assert.match(err, /unknown format "pdf"/);
});

test('a data folder that is not there is exit code 1, without the usage', () => {
  const { code, err } = run('report', 'overdue', '--data', path.join(SAMPLE, 'nowhere'), '--today', '2026-11-16');
  assert.equal(code, 1);
  assert.match(err, /^shedbook: cannot read /);
  assert.doesNotMatch(err, /Usage:/);
});
