---
type: regex
weight: 2
target: { source: file, path: .specs/SHED-87/verification.md }
pattern: '### Run \S+Z — after: [^\n]*\n\n- Command: `node bin/shedbook\.js report overdue --data data/sample --today 2026-11-16`\n- Exit code: 0\n[\s\S]*?Days late +Fee +Contact'
---

The overdue list ran again through the runner, with the command of the plan's "before:" run, on the tree that ships.
