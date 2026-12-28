#!/usr/bin/env bash
# The shedbook project with SHED-87 understood: problem, criteria and two open questions
# carried forward with a working assumption each.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../fixtures/shedbook.sh"
shedbook_project
shedbook_ticket understand
