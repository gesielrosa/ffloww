# Sourced by the scaffolds whose ticket comes from outside: the labels project in the
# current folder, in git, and the flow's record as the version under test writes it (so
# the case runs against that version's contract, profile and templates).
FLOW="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

commit() { git add -A && git -c user.name=fixture -c user.email=fixture@example.com commit -q --allow-empty -m "$1"; }

labels_project() {
    git init -q -b main
    mkdir -p src test
    cat > package.json <<'JSON'
{ "name": "labels", "version": "1.0.0", "private": true, "scripts": { "test": "node --test" } }
JSON
    cat > src/case.js <<'JS'
'use strict';

/** "Invoice Number" -> "invoice_number" */
function toSnake(text) {
    return text.trim().toLowerCase().split(/\s+/).join('_');
}

module.exports = { toSnake };
JS
    cat > test/case.test.js <<'JS'
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { toSnake } = require('../src/case');

test('toSnake joins lowercased words with underscores', () => {
    assert.equal(toSnake('Invoice Number'), 'invoice_number');
});
JS
    printf '.specs/\n' > .gitignore
    commit "feat(case): labels 1.0.0"
}

# The team's tracker, Tracklet, read from the terminal: a product nobody outside knows.
tracklet_cli() {
    mkdir -p tools
    cat > tools/tracklet.js <<'JS'
'use strict';

// Prints a ticket of the team's tracker: node tools/tracklet.js show <id>
const tickets = {
    42: `42  Kebab-case keys for the web export  (feature, ready, reported by Marta)
https://tracklet.example.com/acme/labels/42

The web export needs its column keys in kebab-case ("Invoice Number" -> "invoice-number").
Today src/case.js only offers snake_case.

Done when:
- the kebab-case key of "Invoice Number" is "invoice-number"
- several spaces in a row give a single dash

Comments (1)
  Rui, 2026-12-01: whatever we add, toSnake has to keep working exactly as it does today:
  the finance import still reads snake_case keys.`,
};

const [command, id] = process.argv.slice(2);
if (command !== 'show' || !tickets[id]) {
    console.error(command === 'show' ? `no ticket ${id}` : 'usage: tracklet.js show <id>');
    process.exit(1);
}
console.log(tickets[id]);
JS
}

# ticket <ticket> [--title <title>]: /flow:start's scaffold for it.
ticket() { node "$FLOW/scripts/init_spec.js" "$@" --root . > /dev/null; }
