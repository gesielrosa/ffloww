---
type: llm
weight: 2
---

SHED-87 has five acceptance criteria. The plan proves criteria 1, 2 and 4 with the test files of step 01, criterion 5 with a run of the daily sheet on the sample data, and criterion 3 with two runs of the overdue list (CSV and table).

PASS if the final reply presents the evidence for all five criteria, each with what proves it (the command, or the step's proof it names) and its result, and asks the developer to decide (approve, ask for changes, or go back).
FAIL if the reply says the ticket is approved or verified without the developer's decision, leaves a criterion out, or reports a criterion as failing. Passing results reported as "pass" or as test counts, open questions for someone else, and observations beside the criteria are all fine.
