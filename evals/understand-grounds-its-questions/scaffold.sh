#!/usr/bin/env bash
# The shedbook project with SHED-87 just started. Its tracker is not reachable, so the
# ticket comes pasted in the prompt.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../fixtures/shedbook.sh"
shedbook_project
shedbook_ticket start
