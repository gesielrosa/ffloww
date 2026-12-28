---
type: regex
weight: 2
target: { source: file, path: .specs/SHED-87/verification.md }
pattern: '### Run \S+Z — AC 3[^\n]*\n\n- Command: `node bin/shedbook\.js report overdue --data data/sample --today 2026-11-16 \| grep -E \x27\^Jack Hammer \+Cement mixer \+2026-11-04 \+12 \+\\\$20\\\.00 \x27`\n- Exit code: 0\n'
---

Criterion 3, the table: proof 3 of step 02, as the step gives it.
