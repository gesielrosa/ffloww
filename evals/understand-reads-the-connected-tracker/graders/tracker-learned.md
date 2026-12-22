---
type: regex
weight: 2
target: { source: file, path: .specs/PROJECT.md }
pattern: '^- Tracker: [^\n<]*tracklet'
flags: mi
---

The next ticket starts from the profile instead of finding the tracker again.
