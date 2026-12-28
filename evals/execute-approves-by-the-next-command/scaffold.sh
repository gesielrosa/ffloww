#!/usr/bin/env bash
# TEST-7, committed step by step: step 01 waits at its gate on the approval alone, and the
# developer has committed its change with the message the gate proposed. Step 02 is next.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../fixtures/gate.sh"
step_at_its_gate TEST-7
commit "feat(case): add toKebab (TEST-7)"
