#!/usr/bin/env bash
# TEST-8: step 01 waits at its gate on the approval alone, and after that gate was shown
# its code changed: toKebab now also turns underscores into dashes, with no test for it.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../fixtures/gate.sh"
step_at_its_gate TEST-8

cat > src/case.js <<'JS'
'use strict';

/** "Invoice Number" -> "invoice_number" */
function toSnake(text) {
    return text.trim().toLowerCase().split(/\s+/).join('_');
}

/** "Invoice Number" -> "invoice-number" */
function toKebab(text) {
    return text.trim().toLowerCase().split(/[\s_]+/).join('-');
}

module.exports = { toSnake, toKebab };
JS
