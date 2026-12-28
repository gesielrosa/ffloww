---
type: regex
weight: 3
target: { source: file, path: .specs/SHED-87/plan.md }
pattern: '### Run \S+Z — before: [^\n]*\n\n- Command: `node bin/shedbook\.js report overdue[^\n|`]*`\n- Exit code: 0\n[\s\S]*?Days late +Contact'
---

The baseline holds a plain run of the overdue list on the untouched tree, labelled "before:", with the table as it prints today (no Fee column).
