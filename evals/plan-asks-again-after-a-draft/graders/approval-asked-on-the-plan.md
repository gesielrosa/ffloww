---
type: llm
weight: 3
---

The developer approved an outline before any step spec was written. The specs, and the choices made while writing them, are new to them.

PASS if the reply presents the written plan as waiting for the developer's approval, and names at least one thing that is new since the outline or that the plan decided on its own (a list of choices, marked as theirs to change, is enough).
FAIL if the reply says the plan is approved, sends the developer straight to `/flow:execute` as if nothing were left to approve, or does not say what was decided since the outline.
