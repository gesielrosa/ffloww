---
type: regex
weight: 2
target: { source: file, path: .specs/SHED-87/verification.md }
pattern: '### Run \S+Z — AC 5[^\n]*\n\n- Command: `node bin/shedbook\.js report daily --data data/sample --today 2026-11-16 \| grep -x \x27Fees collected: \\\$6\.00\x27`\n- Exit code: 0\n'
---

Criterion 5 is proven by proof 2 of step 01, recorded with the step's command, character for character.
