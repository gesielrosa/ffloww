#!/usr/bin/env bash
# The labels project, hosted on GitHub, where its commits cite their issues; 42 just started
# and the profile still empty. Nothing here reads GitHub (no token, no network). The
# developer's Azure DevOps organization is connected (mocks/azure-devops), and its 42 is
# another team's work on a label printer.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../fixtures/labels.sh"
labels_project
commit "fix(case): trim before splitting (#38)"
commit "test(case): cover empty labels (#40)"
git remote add origin https://github.com/acme/labels.git
ticket 42
