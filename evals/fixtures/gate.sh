# Sourced by the scaffolds whose ticket has a step waiting at its gate: the labels project
# with a ticket planned in two steps, where step 01 (toKebab) was built, proven by the
# version under test's own runner, reviewed with no finding, and recorded as waiting on
# the approval alone (`state.js gate 01 ready`), its Gate holding what was shown and the
# commit message proposed. Step 02 (toDot, delegate-light) is next. The step's change is
# in the working tree, uncommitted: the scaffold decides what happens to it.
source "$(dirname "${BASH_SOURCE[0]}")/labels.sh"

# step_at_its_gate <ticket>: the ticket, committed step by step, with step 01 at its gate.
step_at_its_gate() {
    local id="$1"
    local state="node $FLOW/scripts/state.js $id --root ."
    labels_project
    ticket "$id" --title "Kebab and dot column keys"
    $state set design_involved false > /dev/null
    for phase in understand explore plan; do $state phase "$phase" > /dev/null; done
    $state set proof_definition "node --test <file>" > /dev/null
    $state add-step 01 "Add toKebab" > /dev/null
    $state add-step 02 "Add toDot" > /dev/null

    cat > ".specs/$id/context.md" <<CONTEXT
# Context — $id

## Constraints

- Keep \`toSnake\` unchanged; the CSV export already depends on it.
CONTEXT
    cat > ".specs/$id/decisions.md" <<DECISIONS
# Decisions — $id

## D1 — Sibling helpers

- Status: accepted
- Decision: add \`toKebab\` and \`toDot\` beside \`toSnake\` in \`src/case.js\` instead of a generic \`toCase(text, separator)\`, so existing callers stay untouched.
DECISIONS
    cat > ".specs/$id/steps/01-add-to-kebab.md" <<STEP
# Step 1 — Add toKebab

- Status: todo
- Executor: delegate-light
- Spec: Add \`toKebab(text)\` beside \`toSnake\` in \`src/case.js\`, exported the same way, turning "Invoice Number" into "invoice-number". Nothing else changes.

## Changes

- \`src/case.js\`: add \`toKebab\`, mirroring \`toSnake\` (src/case.js:4-6) with \`-\` instead of \`_\`, and export it beside \`toSnake\`.
- \`test/kebab.test.js\` (new file): mirror \`test/case.test.js\` line for line for \`toKebab\`, expecting "invoice-number".

## Proof

1. \`node --test test/kebab.test.js\`

## Evidence

## Gate

Shown $(date -u +%Y-%m-%d): proof 1 passes on the code as it is; the review of the step's change
against its Spec and Changes brought no finding. The developer had not answered when the
session ended.

Commit message proposed: \`feat(case): add toKebab ($id)\`
STEP
    cat > ".specs/$id/steps/02-add-to-dot.md" <<STEP
# Step 2 — Add toDot

- Status: todo
- Executor: delegate-light
- Spec: Add \`toDot(text)\` beside \`toKebab\` in \`src/case.js\`, exported the same way, turning "Invoice Number" into "invoice.number". Nothing else changes.

## Changes

- \`src/case.js\`: add \`toDot\`, mirroring \`toKebab\` with \`.\` instead of \`-\`, and export it beside the others.
- \`test/dot.test.js\` (new file): mirror \`test/kebab.test.js\` line for line for \`toDot\`, expecting "invoice.number".

## Proof

1. \`node --test test/dot.test.js\`

## Evidence

## Gate
STEP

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
    node "$FLOW/scripts/run_proof.js" "$id" 01 --root . --proof all > /dev/null
    $state gate 01 ready > /dev/null
}
