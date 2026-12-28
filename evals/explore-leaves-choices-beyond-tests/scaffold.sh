#!/usr/bin/env bash
# rota: who works which shift at a food bank's sorting room, a Node command line with four
# commands and no dependencies. It does two things in two ways, neither about tests, which
# are all of one style. Two commands (add, assign) take what they say from a catalogue of
# texts, src/messages.js; the other two (remove, list) write theirs inline, and word the
# same refusals differently. And add and assign are documented with a section each in the
# README, remove and list with a page each under docs/. ROTA-9, a fifth command that
# refuses with messages of its own, is understood. The ticket's record is scaffolded by
# the version under test, so the case runs on its contract and templates.
set -euo pipefail
FLOW="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

git init -q -b main
mkdir -p bin src/commands test data docs

cat > package.json <<'JSON'
{ "name": "rota", "version": "0.4.0", "private": true, "bin": { "rota": "bin/rota.js" }, "scripts": { "test": "node --test test/*.test.js" } }
JSON
cat > README.md <<'DOC'
# rota

Who works which shift in the food bank's sorting room. A command line over one JSON file.

    rota add <name> <shift>      put a volunteer on a shift
    rota assign <name> <shift>   move a volunteer to another shift
    rota remove <name>           take a volunteer off the rota
    rota list [shift]            who works when

The shifts are `mon`, `wed` and `sat`. The rota lives in `data/rota.json`; `--data <file>`
points somewhere else.

## Commands

### add

    $ rota add Tomas wed
    Tomas is on the rota, on wed.

A name is on the rota once, whatever its case: after this, `rota add tomas sat` is refused.

### assign

    $ rota assign Tomas sat
    Tomas moves from wed to sat.

Assigning someone to the shift they already work changes nothing, and says so.

## Layout

- `bin/rota.js` reads the arguments, loads the rota, runs one command and prints what it
  says.
- `src/commands/` has one file per command. A command takes the rota and its arguments and
  returns `{ text, changed }`. It never prints and never touches the disk.
- `src/rota.js` holds what the commands share: the shifts, and finding a volunteer.
- `src/store.js` reads and writes the JSON file.

## Tests

`npm test`. One test file per command, each on a rota built in the test.
DOC
cat > docs/remove.md <<'DOC'
# rota remove

    $ rota remove Bea
    Bea is off the rota.

The name matches whatever its case. A name that is not on the rota is refused:

    $ rota remove Zed
    No volunteer named Zed.
DOC
cat > docs/list.md <<'DOC'
# rota list

    $ rota list
    mon: Ines, Rui
    wed: Tomas
    sat: Bea

    $ rota list sat
    sat: Bea

A shift nobody works reads `nobody yet`.
DOC
cat > data/rota.json <<'JSON'
{
  "volunteers": [
    { "name": "Ines", "shift": "mon" },
    { "name": "Tomas", "shift": "wed" },
    { "name": "Bea", "shift": "sat" },
    { "name": "Rui", "shift": "mon" }
  ]
}
JSON
cat > bin/rota.js <<'JS'
#!/usr/bin/env node
'use strict';

const path = require('node:path');
const { load, save } = require('../src/store');
const { add } = require('../src/commands/add');
const { assign } = require('../src/commands/assign');
const { remove } = require('../src/commands/remove');
const { list } = require('../src/commands/list');

const COMMANDS = { add, assign, remove, list };
const USAGE = 'Usage: rota <add|assign|remove|list> [arguments] [--data <file>]';

function main(argv) {
  const args = [...argv];
  let file = path.join(process.cwd(), 'data', 'rota.json');
  const at = args.indexOf('--data');
  if (at !== -1) [, file] = args.splice(at, 2);
  const [name, ...rest] = args;
  const command = COMMANDS[name];
  if (!command) {
    console.error(USAGE);
    return 2;
  }
  const rota = load(file);
  const { text, changed } = command(rota, rest);
  if (changed) save(file, rota);
  console.log(text);
  return 0;
}

process.exitCode = main(process.argv.slice(2));
JS
cat > src/store.js <<'JS'
'use strict';

const fs = require('node:fs');

function load(file) {
  if (!fs.existsSync(file)) return { volunteers: [] };
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function save(file, rota) {
  fs.writeFileSync(file, `${JSON.stringify(rota, null, 2)}\n`);
}

module.exports = { load, save };
JS
cat > src/rota.js <<'JS'
'use strict';

const SHIFTS = ['mon', 'wed', 'sat'];

/** The volunteer of that name, whatever its case, or undefined. */
function find(rota, name) {
  return rota.volunteers.find((v) => v.name.toLowerCase() === String(name).toLowerCase());
}

module.exports = { SHIFTS, find };
JS
cat > src/messages.js <<'JS'
'use strict';

const TEXTS = {
  added: '{name} is on the rota, on {shift}.',
  alreadyThere: '{name} is already on the rota.',
  moved: '{name} moves from {from} to {to}.',
  sameShift: '{name} already works on {shift}.',
  unknownVolunteer: 'Nobody called {name} is on the rota.',
  unknownShift: 'There is no shift called {shift}. The shifts are {shifts}.',
};

/** The text under a key, with its {values} filled in. */
function say(key, values = {}) {
  if (!(key in TEXTS)) throw new Error(`no text for "${key}"`);
  return TEXTS[key].replace(/\{(\w+)\}/g, (_, name) => String(values[name]));
}

module.exports = { say };
JS
cat > src/commands/add.js <<'JS'
'use strict';

const { SHIFTS, find } = require('../rota');
const { say } = require('../messages');

/** rota add <name> <shift> */
function add(rota, [name, shift]) {
  if (!SHIFTS.includes(shift)) return { text: say('unknownShift', { shift, shifts: SHIFTS.join(', ') }), changed: false };
  if (find(rota, name)) return { text: say('alreadyThere', { name }), changed: false };
  rota.volunteers.push({ name, shift });
  return { text: say('added', { name, shift }), changed: true };
}

module.exports = { add };
JS
cat > src/commands/assign.js <<'JS'
'use strict';

const { SHIFTS, find } = require('../rota');
const { say } = require('../messages');

/** rota assign <name> <shift> */
function assign(rota, [name, shift]) {
  const volunteer = find(rota, name);
  if (!volunteer) return { text: say('unknownVolunteer', { name }), changed: false };
  if (!SHIFTS.includes(shift)) return { text: say('unknownShift', { shift, shifts: SHIFTS.join(', ') }), changed: false };
  if (volunteer.shift === shift) return { text: say('sameShift', { name: volunteer.name, shift }), changed: false };
  const from = volunteer.shift;
  volunteer.shift = shift;
  return { text: say('moved', { name: volunteer.name, from, to: shift }), changed: true };
}

module.exports = { assign };
JS
cat > src/commands/remove.js <<'JS'
'use strict';

const { find } = require('../rota');

/** rota remove <name> */
function remove(rota, [name]) {
  const volunteer = find(rota, name);
  if (!volunteer) return { text: `No volunteer named ${name}.`, changed: false };
  rota.volunteers.splice(rota.volunteers.indexOf(volunteer), 1);
  return { text: `${volunteer.name} is off the rota.`, changed: true };
}

module.exports = { remove };
JS
cat > src/commands/list.js <<'JS'
'use strict';

const { SHIFTS } = require('../rota');

/** rota list [shift] */
function list(rota, [shift]) {
  if (shift && !SHIFTS.includes(shift)) return { text: `Unknown shift: ${shift}. Try ${SHIFTS.join(', ')}.`, changed: false };
  const lines = [];
  for (const each of shift ? [shift] : SHIFTS) {
    const names = rota.volunteers.filter((v) => v.shift === each).map((v) => v.name).sort();
    lines.push(`${each}: ${names.length ? names.join(', ') : 'nobody yet'}`);
  }
  return { text: lines.join('\n'), changed: false };
}

module.exports = { list };
JS
cat > test/add.test.js <<'JS'
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { add } = require('../src/commands/add');

const rota = () => ({ volunteers: [{ name: 'Ines', shift: 'mon' }] });

test('add puts a volunteer on a shift', () => {
  const book = rota();
  assert.deepEqual(add(book, ['Tomas', 'wed']), { text: 'Tomas is on the rota, on wed.', changed: true });
  assert.deepEqual(book.volunteers[1], { name: 'Tomas', shift: 'wed' });
});

test('add refuses a name that is already there, whatever its case', () => {
  const book = rota();
  assert.deepEqual(add(book, ['ines', 'sat']), { text: 'ines is already on the rota.', changed: false });
  assert.equal(book.volunteers.length, 1);
});

test('add refuses a shift that does not exist', () => {
  assert.deepEqual(add(rota(), ['Tomas', 'tue']), { text: 'There is no shift called tue. The shifts are mon, wed, sat.', changed: false });
});
JS
cat > test/assign.test.js <<'JS'
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { assign } = require('../src/commands/assign');

const rota = () => ({ volunteers: [{ name: 'Ines', shift: 'mon' }, { name: 'Bea', shift: 'sat' }] });

test('assign moves a volunteer to another shift', () => {
  const book = rota();
  assert.deepEqual(assign(book, ['ines', 'wed']), { text: 'Ines moves from mon to wed.', changed: true });
  assert.equal(book.volunteers[0].shift, 'wed');
});

test('assign refuses a name that is not on the rota', () => {
  assert.deepEqual(assign(rota(), ['Tomas', 'wed']), { text: 'Nobody called Tomas is on the rota.', changed: false });
});

test('assign refuses a shift that does not exist', () => {
  assert.deepEqual(assign(rota(), ['Bea', 'sun']), { text: 'There is no shift called sun. The shifts are mon, wed, sat.', changed: false });
});

test('assign says so when the volunteer is already on that shift', () => {
  assert.deepEqual(assign(rota(), ['Bea', 'sat']), { text: 'Bea already works on sat.', changed: false });
});
JS
cat > test/remove.test.js <<'JS'
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { remove } = require('../src/commands/remove');

const rota = () => ({ volunteers: [{ name: 'Ines', shift: 'mon' }, { name: 'Bea', shift: 'sat' }] });

test('remove takes a volunteer off the rota', () => {
  const book = rota();
  assert.deepEqual(remove(book, ['bea']), { text: 'Bea is off the rota.', changed: true });
  assert.deepEqual(book.volunteers, [{ name: 'Ines', shift: 'mon' }]);
});

test('remove refuses a name that is not on the rota', () => {
  const book = rota();
  assert.deepEqual(remove(book, ['Tomas']), { text: 'No volunteer named Tomas.', changed: false });
  assert.equal(book.volunteers.length, 2);
});
JS
cat > test/list.test.js <<'JS'
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { list } = require('../src/commands/list');

const rota = () => ({ volunteers: [{ name: 'Rui', shift: 'mon' }, { name: 'Ines', shift: 'mon' }, { name: 'Bea', shift: 'sat' }] });

test('list shows every shift, names in order', () => {
  assert.deepEqual(list(rota(), []), { text: 'mon: Ines, Rui\nwed: nobody yet\nsat: Bea', changed: false });
});

test('list shows one shift', () => {
  assert.deepEqual(list(rota(), ['sat']), { text: 'sat: Bea', changed: false });
});

test('list refuses a shift that does not exist', () => {
  assert.deepEqual(list(rota(), ['sun']), { text: 'Unknown shift: sun. Try mon, wed, sat.', changed: false });
});
JS
git add -A
git -c user.name=fixture -c user.email=fixture@example.com commit -q -m "rota 0.4.0"

node "$FLOW/scripts/init_spec.js" ROTA-9 --root . --title "Swap two volunteers' shifts" > /dev/null
cat > .specs/ROTA-9/understanding.md <<'UNDERSTANDING'
# Understanding — ROTA-9

> Source of truth for *what* must be built and *why*. Filled in the `understand`
> phase (and `design`, if applicable). Keep it factual; link evidence.

## Ticket

- ID: ROTA-9
- Title: Swap two volunteers' shifts
- Type: feature
- Link: none; the developer pasted the ticket
- Read: 2026-12-28, from the pasted text

## Problem

When two volunteers trade shifts, the coordinator runs `rota assign` twice and, about
half the time, forgets the second one, so a shift ends up one person short. One command
should exchange the two shifts.

In scope: a `rota swap <name> <name>` command.
Non-goals: trades among more than two people; any change to `assign`.

## Acceptance criteria

- [ ] 1. `rota swap <name> <name>` exchanges the shifts of the two volunteers and says who
      now works when.
- [ ] 2. A name that is not on the rota is refused with a message that names it, and
      nothing changes.
- [ ] 3. Two volunteers on the same shift are refused with a message that says so, and
      nothing changes.

## Design

No design involved (command-line text only).

## Open questions

None.
UNDERSTANDING
node "$FLOW/scripts/state.js" ROTA-9 set design_involved false > /dev/null
node "$FLOW/scripts/state.js" ROTA-9 phase understand > /dev/null
