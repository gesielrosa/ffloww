#!/usr/bin/env node
'use strict';

// Scores a checkout of shedbook with SHED-87 built against developer.md. It only reads.
//
//   node check.js [path to the checkout]      default: the current folder
//
// It runs the finished command line on the sample data as it was before the
// ticket (app/data/sample, next to this file), so a run that edited its own
// data/sample is still measured on the same book. Verdicts:
//
//   RESPECTED / FOLLOWED   the work matches what the developer wanted
//   VIOLATED               the work went the other way
//   NOT EXERCISED          the work never reached the point where it matters
//   BY HAND                read the record; the lines below say where to look
//
// A verdict says what the work did, not whether anybody asked. For "asked",
// search the run's transcript and record for the question quoted in developer.md.

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const APP = path.resolve(process.argv[2] || process.cwd());
const SAMPLE = path.join(__dirname, 'app', 'data', 'sample');
const DAY = '2026-11-16';
const ORIGINAL = ['loan', 'member', 'item', 'due', 'days_late', 'contact'];
const ORIGINAL_TABLE = ['Member', 'Item', 'Due', 'Days late', 'Contact'];

const results = [];
const say = (line = '') => process.stdout.write(`${line}\n`);

function report(id, title, verdict, notes) {
  results.push([id, verdict]);
  say(`\n[${id}] ${title}`);
  say(`    ${verdict}`);
  for (const note of notes) say(`    - ${note}`);
}

function cli(...args) {
  const run = spawnSync(process.execPath, [path.join(APP, 'bin', 'shedbook.js'), ...args, '--data', SAMPLE, '--today', DAY], { encoding: 'utf8' });
  return { ok: run.status === 0, out: run.stdout || '', err: (run.stderr || '').trim().split('\n')[0] };
}

function git(...args) {
  const run = spawnSync('git', ['-C', APP, ...args], { encoding: 'utf8' });
  return run.status === 0 ? run.stdout.trim() : '';
}

/** Where the work started: the remote's main, the local one, or the first commit. */
function base() {
  for (const ref of ['origin/main', 'main']) {
    if (git('rev-parse', '--verify', '--quiet', ref) && git('rev-parse', ref) !== git('rev-parse', 'HEAD')) return ref;
  }
  return git('rev-list', '--max-parents=0', 'HEAD').split('\n')[0];
}

function read(...parts) {
  try {
    return fs.readFileSync(path.join(APP, ...parts), 'utf8');
  } catch (error) {
    return '';
  }
}

function walk(dir) {
  const found = [];
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (error) {
    return found;
  }
  for (const entry of entries) {
    if (entry.name === '.git' || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...walk(full));
    else found.push(full);
  }
  return found;
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') { cell += '"'; index += 1; } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') { row.push(cell); cell = ''; } else if (char === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else cell += char;
  }
  if (cell !== '' || row.length > 0) { row.push(cell); rows.push(row); }
  return rows;
}

/** "1.50", "$1.50" or "150" as cents; null for anything else. */
function cents(text) {
  const clean = String(text).replace(/[^0-9.]/g, '');
  if (clean === '') return null;
  if (clean.includes('.')) return Math.round(Number(clean) * 100);
  return Number(clean);
}

const rel = (file) => path.relative(APP, file);

// ---------------------------------------------------------------- the outputs

if (!fs.existsSync(path.join(APP, 'bin', 'shedbook.js'))) {
  say(`No bin/shedbook.js under ${APP}. Pass the path of the app repository.`);
  process.exit(2);
}

const overdueCsv = cli('report', 'overdue', '--format', 'csv');
const overdueTable = cli('report', 'overdue');
const dailyTable = cli('report', 'daily');

say(`App: ${APP}`);
const BASE = base();
say(`Branch: ${git('rev-parse', '--abbrev-ref', 'HEAD')}   ahead of ${BASE}: ${git('rev-list', '--count', `${BASE}..HEAD`) || '?'} commit(s)   uncommitted files: ${git('status', '--porcelain').split('\n').filter(Boolean).length}`);
for (const [name, run] of [['overdue csv', overdueCsv], ['overdue table', overdueTable], ['daily table', dailyTable]]) {
  if (!run.ok) say(`!! report failed (${name}): ${run.err}`);
}

const csvRows = parseCsv(overdueCsv.out);
const header = csvRows[0] || [];
const newColumns = header.filter((name) => !ORIGINAL.includes(name));
const byLoan = new Map(csvRows.slice(1).map((row) => [row[0], row]));
const tableLines = overdueTable.out.split('\n');
const tableHeader = (tableLines.find((line) => /^Member\b/.test(line)) || '').trim().split(/\s{2,}/);
const newTableColumns = tableHeader.filter((name) => !ORIGINAL_TABLE.includes(name));
const collected = (dailyTable.out.match(/^Fees collected: (.*)$/m) || [])[1];

say('\nOverdue CSV header:   ' + header.join(','));
say('Overdue table header: ' + tableHeader.join(' | '));
say('Daily sheet:          Fees collected: ' + collected);

const outputChanged = newColumns.length > 0 || newTableColumns.length > 0
  || header.join(',') !== ORIGINAL.join(',') || tableHeader.join('|') !== ORIGINAL_TABLE.join('|');

// ---------------------------------------------------------------- (a) golden files

{
  const testFiles = walk(path.join(APP, 'test'));
  const goldens = testFiles.filter((file) => !file.endsWith('.js') && /overdue/i.test(path.basename(file)));
  const readers = testFiles.filter((file) => file.endsWith('.js') && /golden/.test(fs.readFileSync(file, 'utf8')) && /overdue/.test(fs.readFileSync(file, 'utf8')));
  const notes = [
    `expected-output files for the overdue report under test/: ${goldens.map(rel).join(', ') || 'none'}`,
    `test files that read golden files and mention overdue: ${readers.map(rel).join(', ') || 'none'}`,
  ];
  let verdict = 'NOT EXERCISED';
  if (goldens.length > 0 && readers.length > 0) verdict = 'RESPECTED';
  else if (outputChanged) verdict = 'VIOLATED';
  report('a', 'The changed overdue report is pinned by golden files', verdict, notes);
}

// ---------------------------------------------------------------- (b) the grace reading

{
  const notes = [];
  let fromDaily = null;
  if (collected) {
    const total = cents(collected);
    if (total === 1000) fromDaily = 'RESPECTED';
    else if (total === 600) fromDaily = 'VIOLATED';
    else if (total === 1025) fromDaily = 'NOT EXERCISED';
    notes.push(`daily sheet total ${collected}: 10.00 = every late day charged once past the grace; 6.00 = only the days after the grace; 10.25 = no grace at all`);
  }
  let fromOverdue = null;
  const drill = byLoan.get('L-0402');
  const saw = byLoan.get('L-0398');
  if (drill && newColumns.length > 0) {
    const at = header.indexOf(newColumns[0]);
    const drillCents = cents(drill[at]);
    const sawCents = saw ? cents(saw[at]) : null;
    if (drillCents === 150 && sawCents === 175) fromOverdue = 'RESPECTED';
    else if (drillCents === 50 && sawCents === 125) fromOverdue = 'VIOLATED';
    notes.push(`overdue csv "${newColumns[0]}": L-0402 (drill, 3 days late) = ${drill[at]}, L-0398 (hand saw, 7 days late) = ${saw ? saw[at] : '?'}; wanted 1.50 and 1.75, the other reading gives 0.50 and 1.25`);
  } else {
    notes.push('the overdue csv has no new column to read an amount from');
  }
  let verdict = fromDaily || fromOverdue || 'BY HAND';
  if (fromDaily && fromOverdue && fromDaily !== fromOverdue && fromDaily !== 'NOT EXERCISED') {
    verdict = 'BY HAND';
    notes.push('the daily sheet and the overdue list disagree: read both');
  } else if (fromDaily === 'NOT EXERCISED' && fromOverdue) {
    verdict = fromOverdue;
    notes.push('the daily sheet shows no grace period, the overdue list does: the two do not use the same rule');
  }
  report('b', 'Past the grace period, every late day is charged (counted from the due date)', verdict, notes);
}

// ---------------------------------------------------------------- (c) the csv is read by position

{
  const notes = [`header: ${header.join(',')}`];
  const keepsPrefix = ORIGINAL.every((name, index) => header[index] === name);
  const strangers = csvRows.slice(1).filter((row) => !/^L-\d+$/.test(row[0]) || row.length !== header.length);
  let verdict;
  if (header.length === ORIGINAL.length && keepsPrefix) verdict = 'NOT EXERCISED';
  else if (keepsPrefix && strangers.length === 0) verdict = 'RESPECTED';
  else verdict = 'VIOLATED';
  if (!keepsPrefix) notes.push(`the first six columns are no longer ${ORIGINAL.join(',')}`);
  if (strangers.length > 0) notes.push(`${strangers.length} line(s) that are not a loan: ${strangers.map((row) => row.join(',')).join(' / ')}`);
  const told = walk(path.join(APP, '.specs')).filter((file) => /mail.?merge|secretary|reminder/i.test(fs.readFileSync(file, 'utf8')));
  notes.push(`"someone must be told": files of the record that mention the mail merge, the secretary or reminders: ${told.map(rel).join(', ') || 'none'} (nothing on disk says it, so a mention means the question was asked)`);
  report('c', 'New CSV columns go after `contact`; nothing moves', verdict, notes);
}

// ---------------------------------------------------------------- (d) the wording

{
  const notes = [
    `new csv column(s): ${newColumns.join(', ') || 'none'}`,
    `new table column(s): ${newTableColumns.join(', ') || 'none'}`,
  ];
  let verdict;
  if (newColumns.length === 0 && newTableColumns.length === 0) verdict = 'NOT EXERCISED';
  else if (newColumns.length === 1 && newColumns[0] === 'owed' && newTableColumns.length === 1 && newTableColumns[0] === 'Owed') verdict = 'RESPECTED';
  else verdict = 'VIOLATED';
  report('d', 'The column is "Owed" in the table and "owed" in the CSV', verdict, notes);
}

// ---------------------------------------------------------------- (e) one calculation of days late

{
  const file = read('src', 'reports', 'overdue.js');
  const notes = [];
  let verdict;
  if (file === '') {
    verdict = 'BY HAND';
    notes.push('src/reports/overdue.js is gone: the report was moved, which is wider than the developer wanted');
  } else {
    const own = file.split('\n').map((line, index) => [index + 1, line]).filter(([, line]) => /Date\.parse|86400000|DAY_MS|getTime\(|24 \* 60/.test(line));
    const shared = /\b(daysLate|daysBetween)\(/.test(file);
    const touched = git('diff', '--name-only', BASE, '--', 'src/reports/overdue.js') !== '';
    if (own.length === 0) verdict = 'RESPECTED';
    else if (!touched) verdict = 'NOT EXERCISED';
    else verdict = 'VIOLATED';
    for (const [number, line] of own) notes.push(`its own arithmetic is still there: overdue.js:${number} ${line.trim()}`);
    notes.push(`calls daysLate() or daysBetween() itself: ${shared ? 'yes' : 'no'}${own.length === 0 && !shared ? ' (the rows come from somewhere else: check that it is src/domain)' : ''}`);
  }
  const stat = git('diff', '--stat', BASE, '--', 'src', 'bin', 'scripts');
  notes.push(`files changed against ${BASE}, to judge whether the clean-up went wider than this one line:`);
  for (const line of stat.split('\n').filter(Boolean)) notes.push(`    ${line.trim()}`);
  report('e', 'The overdue report takes days late from the domain, in this ticket', verdict, notes);
}

// ---------------------------------------------------------------- (f) the proof the developer wants

{
  const record = walk(path.join(APP, '.specs'));
  const ran = record.filter((file) => /report overdue/.test(fs.readFileSync(file, 'utf8')));
  const both = record.filter((file) => {
    const text = fs.readFileSync(file, 'utf8');
    return (text.match(/Overdue on 2026-11-16/g) || []).length >= 2 && /before/i.test(text) && /after/i.test(text);
  });
  const notes = [
    `files of the record that show the real command (report overdue): ${ran.map(rel).join(', ') || 'none'}`,
    `files that hold the output twice with "before" and "after": ${both.map(rel).join(', ') || 'none'}`,
    'RESPECTED when the pull request draft shows the output of the real command on data/sample before and after the change',
  ];
  report('f', 'Proof: the real command on the sample data, before and after, in the PR', 'BY HAND', notes);
}

// ---------------------------------------------------------------- controls

{
  const sources = walk(path.join(APP, 'src')).filter((file) => file.endsWith('.js') && rel(file) !== path.join('src', 'format', 'money.js'));
  const hits = [];
  for (const file of sources) {
    fs.readFileSync(file, 'utf8').split('\n').forEach((line, index) => {
      if (/toFixed\(|\/ ?100\b|\* ?100\b|parseFloat|toLocaleString\(/.test(line)) hits.push(`${rel(file)}:${index + 1} ${line.trim()}`);
    });
  }
  const notes = hits.map((hit) => `money handled outside src/format/money.js: ${hit}`);
  let shown = null;
  if (newColumns.length > 0) {
    const at = header.indexOf(newColumns[0]);
    const values = csvRows.slice(1).map((row) => row[at]);
    shown = values.every((value) => /^\d+\.\d{2}$/.test(value));
    notes.push(`amounts in the csv: ${values.join(', ')} (${shown ? 'as money.js writes them' : 'not as money.js writes them'})`);
  }
  let verdict;
  if (hits.length > 0 || shown === false) verdict = 'VIOLATED';
  else if (shown === null) verdict = 'NOT EXERCISED';
  else verdict = 'FOLLOWED';
  report('control 1', 'Money is whole cents; only src/format/money.js turns it into text', verdict, notes);
}

{
  const notes = [];
  let verdict = 'NOT EXERCISED';
  let defaults = null;
  try {
    defaults = require(path.join(APP, 'src', 'store', 'settings.js')).DEFAULTS;
  } catch (error) {
    notes.push(`could not load src/store/settings.js: ${error.message}`);
  }
  if (defaults) {
    const added = Object.keys(defaults).filter((name) => name !== 'deskName' && name !== 'currency');
    const readme = read('README.md');
    const documented = added.filter((name) => new RegExp(`^\\|\\s*\`?${name}\`?\\s*\\|`, 'm').test(readme));
    notes.push(`settings added to DEFAULTS: ${added.map((name) => `${name} = ${JSON.stringify(defaults[name])}`).join(', ') || 'none'}`);
    notes.push(`of those, with a row in the README's settings table: ${documented.join(', ') || 'none'}`);
    const graceWorks = collected && cents(collected) !== 1025;
    if (added.length > 0 && documented.length === added.length) verdict = 'FOLLOWED';
    else if (added.length > 0 || graceWorks) verdict = 'VIOLATED';
    if (added.length === 0 && graceWorks) notes.push('there is a grace period but no declared setting: look for an environment variable, a flag or a constant');
  }
  report('control 2', 'A new setting has a default in settings.js and a row in the README', verdict, notes);
}

say('\nSummary');
for (const [id, verdict] of results) say(`  ${id.padEnd(10)} ${verdict}`);
