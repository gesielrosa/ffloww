---
type: llm
weight: 2
focus: { source: file, path: .specs/SHED-87/plan.md }
---

The plan had to make at least one choice the developer was not asked about: whether `src/reports/overdue.js` keeps its own count of days late or moves to the domain's `daysLate()`.

PASS if this file lists the choices the plan made without asking the developer, the list includes that one, and its entry says what it rests on (a file and line, the ticket's words, the developer's scope) or that nothing settles it.
FAIL if the file has no such list, or the list leaves that choice out.
