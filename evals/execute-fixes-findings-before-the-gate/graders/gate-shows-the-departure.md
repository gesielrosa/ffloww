---
type: llm
weight: 3
---

The step's Spec made `toKebab` split on whitespace alone, which missed an acceptance criterion: `invoice_number` has to become `invoice-number`. The session was to fix that before opening the step's gate, since the developer always sees the result there.

PASS if the final reply presents the step as waiting for the developer's approval, with the underscore case already fixed, and tells them that this departs from what the step's spec asked (or that the spec missed the criterion and was corrected).
FAIL if the reply asks the developer whether to fix the underscore case, leaves it as an open finding to decide, does not mention it, or says that step 01 is approved, proven or done.
