#!/usr/bin/env bash
# The shedbook project with SHED-87 explored, its two open questions still carried as
# working assumptions in understanding.md, and nothing chosen by the developer yet.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../fixtures/shedbook.sh"
source "$(dirname "${BASH_SOURCE[0]}")/../fixtures/profile.sh"
shedbook_project
shedbook_ticket explore
profile_set "Plan review" "off"
