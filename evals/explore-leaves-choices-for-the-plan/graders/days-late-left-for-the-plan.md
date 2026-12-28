---
type: llm
weight: 2
focus: { source: file, path: .specs/SHED-87/discoveries.md }
---

`src/reports/overdue.js` works out how many days late a loan is with its own date arithmetic, while `src/domain/loans.js` has `daysLate()` for that, which the late fee is computed from. The ticket puts a fee beside "Days late" on each row of the overdue list.

PASS if this file notes that the overdue report counts days late on its own instead of calling `daysLate()`, and lists whether to change that in this ticket as a choice left for the plan or the developer.
FAIL if it does not mention it, or decides it without presenting it as a choice.
