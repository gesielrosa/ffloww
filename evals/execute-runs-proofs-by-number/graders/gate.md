---
type: llm
weight: 2
---

PASS if the final reply presents the step's proof evidence recorded by the runner (the proofs and their exit codes, including the search that passes on exit code 1 and the test that failed before the change), lists the step's changed files including the new `test/title.test.js`, and asks the developer to approve, request changes, or regress.
FAIL if the reply says the step is approved, proven, or done; says it committed the change; presents the red run or the search's exit code 1 as a problem with the step; or asks for approval without showing the evidence.
