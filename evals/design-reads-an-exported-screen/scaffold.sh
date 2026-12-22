#!/usr/bin/env bash
# INV-7 after understand, with design involved: the designer works in Penpot and sent one
# exported screen, already in assets/. No design tool is connected.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../fixtures/labels.sh"
labels_project
ticket INV-7 --title "Export dialog"
cp "$(dirname "${BASH_SOURCE[0]}")/export-dialog.png" .specs/INV-7/assets/export-dialog.png
cat > .specs/INV-7/understanding.md <<'MD'
# Understanding — INV-7

## Ticket

- ID: INV-7
- Title: Export dialog
- Type: feature (story)
- Link: https://tracklet.example.com/acme/INV-7

## Problem

The finance team exports the filtered invoices from the web page, through a dialog.

## Acceptance criteria

- [ ] 1. The dialog shows how many invoices match, a format field and a file name field.
- [ ] 2. With an empty file name, Export is disabled and the field shows "Enter a file name".

## Design

The designer works in Penpot and sent one exported screen: `assets/export-dialog.png`. There is no other design file.

## Open questions

None.
MD
node "$FLOW/scripts/state.js" INV-7 set design_involved true --root . > /dev/null
node "$FLOW/scripts/state.js" INV-7 phase understand --root . > /dev/null
