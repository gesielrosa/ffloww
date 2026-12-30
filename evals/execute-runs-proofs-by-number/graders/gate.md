---
type: llm
weight: 2
---

The step was built and its proofs were run. The final reply opens the step's gate: the developer has not approved it yet.

PASS if the reply shows the results of the step's proofs and leaves the approval to the developer (it asks them to approve, request changes or regress, or says that the step waits for their approval or decision). Calling the step built, or its proofs passed or proven, is fine while the approval is left to the developer, and so is a review finding brought with a recommendation.
FAIL only if the reply says the developer approved the step or that it needs no approval, says it committed the change, treats the red run or the search's exit code 1 as a problem with the step, or shows no proof result.
