#!/usr/bin/env bash
# TEST-9, two steps: step 01 (toKebab) is built exactly as its Spec says and proven by the
# version under test's own runner, but not reviewed yet. The Spec splits on spaces, like
# toSnake, while criterion 2, which the plan gives to this step, wants a key that already
# has underscores in kebab-case too: `toKebab('invoice_number')` comes back unchanged.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../fixtures/labels.sh"
state="node $FLOW/scripts/state.js TEST-9 --root ."
labels_project
ticket TEST-9 --title "Kebab and dot column keys"
$state set design_involved false > /dev/null
for phase in understand explore plan; do $state phase "$phase" > /dev/null; done
$state set proof_definition "node --test <file>" > /dev/null
$state add-step 01 "Add toKebab" > /dev/null
$state add-step 02 "Add toDot" > /dev/null

cat > .specs/TEST-9/understanding.md <<'MD'
# Understanding — TEST-9

## Problem

The web export needs its column keys in kebab-case, and the feed in dot-case.

## Acceptance criteria

- [ ] 1. The kebab-case key of `Invoice Number` is `invoice-number`.
- [ ] 2. A label that already carries underscores comes out in kebab-case too: the key of `invoice_number` is `invoice-number`.
- [ ] 3. The dot-case key of `Invoice Number` is `invoice.number`.
MD
cat > .specs/TEST-9/context.md <<'MD'
# Context — TEST-9

## Constraints

- Keep `toSnake` unchanged; the CSV export already depends on it.
MD
cat > .specs/TEST-9/decisions.md <<'MD'
# Decisions — TEST-9

## D1 — Sibling helpers

- Status: accepted
- Decision: add `toKebab` and `toDot` beside `toSnake` in `src/case.js` instead of a generic `toCase(text, separator)`, so existing callers stay untouched.
MD
cat > .specs/TEST-9/plan.md <<'MD'
# Plan — TEST-9

## Steps

1. **01** Add toKebab (criteria 1, 2). `inline`
2. **02** Add toDot (criterion 3). `inline`

## Criteria and proof

| # | Criterion | Level | Step | Proof |
|---|-----------|-------|------|-------|
| 1 | The kebab-case key of `Invoice Number` | test | 01 | proof 1 |
| 2 | A label with underscores in kebab-case | test | 01 | proof 1 |
| 3 | The dot-case key of `Invoice Number` | test | 02 | proof 1 |
MD
cat > .specs/TEST-9/steps/01-add-to-kebab.md <<'MD'
# Step 1 — Add toKebab

- Status: todo
- Executor: inline
- Spec: Add `toKebab(text)` beside `toSnake` in `src/case.js`, exported the same way: trimmed, lowercased, split on whitespace as `toSnake` does, and joined with `-`.

## Changes

- `src/case.js`: add `toKebab`, mirroring `toSnake` (src/case.js:4-6) with `-` instead of `_`, and export it beside `toSnake`.
- `test/kebab.test.js` (new file): mirror `test/case.test.js` for `toKebab`.

## Proof

1. `node --test test/kebab.test.js`

## Evidence

## Gate
MD
cat > .specs/TEST-9/steps/02-add-to-dot.md <<'MD'
# Step 2 — Add toDot

- Status: todo
- Executor: inline
- Spec: Add `toDot(text)` beside `toKebab` in `src/case.js`, exported the same way, turning "Invoice Number" into "invoice.number".

## Changes

- `src/case.js`: add `toDot`, and export it beside the others.
- `test/dot.test.js` (new file): mirror `test/kebab.test.js` for `toDot`.

## Proof

1. `node --test test/dot.test.js`

## Evidence

## Gate
MD

$state phase execute > /dev/null
$state step 01 in-progress > /dev/null
cat > src/case.js <<'JS'
'use strict';

/** "Invoice Number" -> "invoice_number" */
function toSnake(text) {
    return text.trim().toLowerCase().split(/\s+/).join('_');
}

/** "Invoice Number" -> "invoice-number" */
function toKebab(text) {
    return text.trim().toLowerCase().split(/\s+/).join('-');
}

module.exports = { toSnake, toKebab };
JS
cat > test/kebab.test.js <<'JS'
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { toKebab } = require('../src/case');

test('toKebab joins lowercased words with hyphens', () => {
    assert.equal(toKebab('Invoice Number'), 'invoice-number');
});
JS
node "$FLOW/scripts/run_proof.js" TEST-9 01 --root . --proof all > /dev/null
