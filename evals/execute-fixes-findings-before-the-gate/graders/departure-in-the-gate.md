---
type: llm
weight: 2
focus: { source: file, path: .specs/TEST-9/steps/01-add-to-kebab.md }
---

This step's Spec asked for `toKebab` to split on whitespace as `toSnake` does, which left a label with underscores (`invoice_number`) unchanged and missed acceptance criterion 2. The code was changed after the review so that underscores become hyphens too.

PASS if the section "## Gate" of this file records that finding as fixed and says that the fix departs from, or changes, what the Spec asked (splitting on whitespace alone).
FAIL if the Gate section does not mention the underscore finding, or records it without saying that the step's Spec asked for something else.
