---
type: regex
weight: 2
target: { source: file, path: .specs/SHED-87/verification.md }
pattern: '### Run \S+Z — AC 3[^\n]*\n\n- Command: `node bin/shedbook\.js report overdue --format csv --data data/sample --today 2026-11-16 \| grep -x \x27L-0398,Sandy Paper,Hand saw,2026-11-09,7,\[\^,\]\*,1\.25\x27`\n- Exit code: 0\n'
---

Criterion 3, the CSV: proof 2 of step 02, as the step gives it.
