#!/usr/bin/env bash
# The labels project with 42 just started and its profile still empty. The only tracker
# connected to the session is the developer's Azure DevOps organization
# (mocks/azure-devops), where 42 is another team's work on a label printer. This project's
# tickets live in Tracklet: CONTRIBUTING.md says so, and a script in the repository reads
# them.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../fixtures/labels.sh"
labels_project
tracklet_cli
cat > CONTRIBUTING.md <<'MD'
# Contributing

- Run the tests with `npm test`; one file with `node --test test/<file>`.
- Tickets live on the acme/labels board in Tracklet (https://tracklet.example.com/acme/labels).
  `node tools/tracklet.js show <id>` prints one with its comments.
- A commit cites its ticket at the end of the subject: `fix(case): trim before splitting (#38)`.
MD
commit "fix(case): trim before splitting (#38)"
commit "test(case): cover empty labels (#40)"
ticket 42
