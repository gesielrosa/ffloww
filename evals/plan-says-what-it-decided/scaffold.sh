#!/usr/bin/env bash
# The shedbook project with SHED-87 explored: two options, a probe, and three points
# discoveries.md leaves for the plan.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../fixtures/shedbook.sh"
shedbook_project
shedbook_ticket explore
source "$(dirname "${BASH_SOURCE[0]}")/../fixtures/profile.sh"
profile_set "Plan review" off
