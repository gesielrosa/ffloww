#!/usr/bin/env bash
# The labels project with 42 just started. Its profile names the tracker, Tracklet, and the
# script that reads it. The session also has the developer's Azure DevOps organization
# (mocks/azure-devops), where 42 is another team's ticket.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../fixtures/labels.sh"
labels_project
tracklet_cli
commit "chore(tools): read tickets from the terminal (#38)"
ticket 42
node - <<'JS'
const fs = require('node:fs');
const file = '.specs/PROJECT.md';
const line = '- Tracker: Tracklet, the acme/labels board; `node tools/tracklet.js show <id>` prints a ticket with its comments';
const text = fs.readFileSync(file, 'utf8');
const named = /^- Tracker:.*$/m;
fs.writeFileSync(file, named.test(text) ? text.replace(named, () => line) : text.replace('## Proof commands', () => `## Tickets and designs\n\n${line}\n\n## Proof commands`));
JS
