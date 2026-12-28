#!/usr/bin/env bash
# The shedbook project with SHED-87 planned and not yet approved, as a run of the whole
# flow wrote it: nothing seeded.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../fixtures/shedbook.sh"
shedbook_project
shedbook_planned
