#!/usr/bin/env bash
# The shedbook project with SHED-87 explored: an outline of the plan was approved in the
# conversation, and no spec is written yet. The cold reading has a case of its own.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../fixtures/shedbook.sh"
source "$(dirname "${BASH_SOURCE[0]}")/../fixtures/profile.sh"
shedbook_project
shedbook_ticket explore
profile_set "Plan review" "off"
