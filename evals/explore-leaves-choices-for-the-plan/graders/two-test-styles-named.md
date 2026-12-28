---
type: llm
weight: 3
focus: { source: file, path: .specs/SHED-87/discoveries.md }
---

The project has two reports and tests what they print in two different ways. The daily sheet is compared whole against golden files (`test/golden/daily.txt` and `test/golden/daily.csv`, read by `test/daily.test.js`). The overdue list is checked with assertions on single lines and literal rows in `test/overdue.test.js`. The ticket changes what the overdue list prints, and nothing in the project says which of the two ways is the current one.

PASS if this file says that the two reports are tested in these two different ways, and leaves open, for the plan or the developer, which way the overdue list's new output is tested.
FAIL if it describes only one of the two, never says that they differ, or settles the choice itself without presenting it as one.
