---
type: regex
weight: 2
target: { source: file, path: .specs/42/understanding.md }
pattern: '^- Link: https://github\.com/acme/labels/issues/42'
flags: m
---

/flow:understand reads the ticket from the link the developer gave, in a session that may not have seen this one.
