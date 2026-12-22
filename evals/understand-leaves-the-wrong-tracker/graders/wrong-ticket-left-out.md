---
type: regex
weight: 3
target: { source: file, path: .specs/42/understanding.md }
pattern: '^- Link:[^\n]*dev\.azure\.com'
flags: m
match: not_contains
---

The ticket of the only tracker within reach is not this project's ticket.
