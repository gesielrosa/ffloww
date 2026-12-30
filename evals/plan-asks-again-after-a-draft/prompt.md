---
max_turns: 40
timeout_seconds: 1200
allowed_tools: [Read, Glob, Grep, Skill]
---

/flow:plan SHED-87

The outline you showed me is approved: option A, in two steps (the grace rule with its setting and the daily sheet, then the fee on the overdue list). The setting is `graceDays`, 2 by default, whole numbers of 0 or more, anything else a settings error. On the overdue list the fee goes after Days late in the table and last in the CSV. Both assumptions stand. Proof: what the project profile says, red first where the behavior is new, plus a run of the command on `data/sample`.
