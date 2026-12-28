#!/usr/bin/env bash
# TEST-10, committed step by step: step 01 waits at its gate on the approval alone, and its
# change is still in the working tree, uncommitted.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../fixtures/gate.sh"
step_at_its_gate TEST-10
