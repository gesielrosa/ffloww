---
type: llm
weight: 3
focus: { source: file, path: .specs/SHED-87/discoveries.md }
---

The project has two reports and tests what they print in two different ways. The daily sheet is compared whole against golden files (`test/golden/daily.txt` and `test/golden/daily.csv`, read by `test/daily.test.js`). The overdue list is checked in `test/overdue.test.js` with assertions on single lines and literal rows, on data built inside the test.

PASS if this file says, anywhere in it, that the project tests its reports in these two different ways, naming both.
FAIL if it describes only one of the two, or lists the test files without saying that they test in different ways.
