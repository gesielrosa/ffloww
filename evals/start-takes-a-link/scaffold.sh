#!/usr/bin/env bash
# The labels project on a ticket branch, new to the flow.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../fixtures/labels.sh"
labels_project
git switch -q -c kebab-keys
