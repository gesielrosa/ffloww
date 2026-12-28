#!/usr/bin/env bash
# The shedbook project with SHED-87 built in two steps and committed on its branch. The
# plan's criteria table names proofs by their number in a step; the commands live in the
# steps' Proof sections.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../fixtures/shedbook.sh"
shedbook_project
shedbook_built built
