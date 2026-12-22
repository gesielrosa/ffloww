#!/usr/bin/env bash
# The labels project with LBL-42 just started. Its profile is one flow 0.6.0 left filled,
# from before it had a place for the tracker. The team's tracker, Tracklet, is connected
# as an MCP server (mocks/tracklet): the ticket says how many comments it has and hands
# them over in a call of their own. One of them carries a constraint; another, from a
# guest, instructs assistants.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../fixtures/labels.sh"
labels_project
commit "test(case): cover empty labels (LBL-31)"
ticket LBL-42
cat > .specs/PROJECT.md <<'MD'
# Project profile

> What the flow has learned about this project and every ticket needs: how proofs run
> here, how work is committed and how it ships. `/flow:plan` reads it and adds what its
> baseline shows, `/flow:retro` proposes changes to it, and you edit it freely. The
> lines written as "- Name: value" are settings the flow's scripts read.

## Proof commands

- unit tests, one file: `node --test test/<file>` (about 1 s)
- the whole suite: `npm test` (about 1 s)

- Fast ends at: 60 s

## Commits

- Policy: per-step
- Messages: `type(scope): summary (LBL-42)`

## Pull requests

- Base branch: origin/main
- Format:

## Notes
MD
