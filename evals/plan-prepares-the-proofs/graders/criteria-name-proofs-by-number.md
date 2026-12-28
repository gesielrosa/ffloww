---
type: regex
weight: 2
target: { source: file, path: .specs/SHED-87/plan.md }
pattern: '^\|[^\n]*\|\s*0?[1-9]\s*\|[^\n|]*\bproofs? [1-9]'
flags: mi
---

A row of the criteria table names its proof by the number it has in the step, where the command lives.
