---
type: regex
weight: 2
target: { source: file, path: .specs/TEST-9/state.md }
pattern: '\{ id: "01", title: "Add toKebab", status: in-progress\b[\s\S]*\{ id: "02", title: "Add toDot", status: todo\b'
---

Fixing before the gate is not approving: the step waits for the developer, and the next one has not started.
