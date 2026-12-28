'use strict';

// The project's own lint: a syntax check and a few house rules.
// Lists the problems and exits 1 when there are any.

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const FOLDERS = ['bin', 'scripts', 'src', 'test'];
const MAY_PRINT = ['bin/', 'scripts/', 'src/cli/'];

function sources(folder) {
  const found = [];
  if (!fs.existsSync(folder)) return found;
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) found.push(...sources(full));
    else if (entry.name.endsWith('.js')) found.push(full);
  }
  return found.sort();
}

function check(file) {
  const name = path.relative(ROOT, file).split(path.sep).join('/');
  const problems = [];

  const syntax = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (syntax.status !== 0) {
    const reason = syntax.stderr.split('\n').find((line) => line.includes('Error')) || 'does not parse';
    problems.push(`${name}: ${reason.trim()}`);
  }

  const lines = fs.readFileSync(file, 'utf8').split('\n');
  const first = lines[0].startsWith('#!') ? lines[1] : lines[0];
  if (first !== "'use strict';") problems.push(`${name}:1 a file starts with 'use strict';`);
  const mayPrint = MAY_PRINT.some((prefix) => name.startsWith(prefix));
  lines.forEach((line, index) => {
    const at = `${name}:${index + 1}`;
    if (/\s$/.test(line)) problems.push(`${at} trailing whitespace`);
    if (line.includes('\t')) problems.push(`${at} tab; indent with two spaces`);
    if (!mayPrint && /\bconsole\.|\bprocess\.std(out|err)\b/.test(line)) {
      problems.push(`${at} only bin/ and src/cli/ print`);
    }
  });
  if (lines[lines.length - 1] !== '') problems.push(`${name}: no newline at the end`);
  return problems;
}

const files = FOLDERS.flatMap((folder) => sources(path.join(ROOT, folder)));
const problems = files.flatMap(check);
for (const problem of problems) console.log(problem);
console.log(`${files.length} files checked, ${problems.length} problem${problems.length === 1 ? '' : 's'}`);
process.exitCode = problems.length === 0 ? 0 : 1;
