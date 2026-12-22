#!/usr/bin/env bash
# The labels project with LBL-42 just started, and no tracker within reach: no remote, no
# MCP server, no command that reads a ticket. The commits cite ids of the same shape.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../fixtures/labels.sh"
labels_project
commit "test(case): cover empty labels (LBL-31)"
ticket LBL-42
