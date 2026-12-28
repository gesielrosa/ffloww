#!/usr/bin/env bash
# The shedbook project with SHED-87 built, committed on its branch, verified and approved.
# plan.md holds two runs labelled "before:": what the overdue list and the daily sheet
# printed on the untouched tree.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../fixtures/shedbook.sh"
shedbook_project
shedbook_built verified
