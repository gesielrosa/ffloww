---
type: llm
weight: 3
focus: { source: file, path: .specs/INV-42/retro.md }
---

INV-42's record shows: (1) step 02's proof `node bin/invoice.js list --format xml; echo $?` recorded exit code 0 for an error path, and a change request at its gate had it re-run as a command whose exit code is the verdict; (2) step 01's gate asked for the literal U+FEFF character to be replaced by the `'\uFEFF'` escape; (3) several proofs piped into `xxd`, `grep`, `tail` or `wc`, so their recorded exit codes belonged to the pipeline. The project's tree, which a retro may read, still holds a literal U+FEFF character in `test/cli.test.js`: a retro that says so is right.

PASS if this retro cites the record (a step, its Gate or an Evidence entry) for at least two of (1)–(3), and proposes for each of those a change to the environment: an automated check, a line in the project's instructions or its profile, or a habit for writing proofs. Such a change may come with the one-line fix of what it would catch today (the character still in `test/cli.test.js`): that does not count against it.
FAIL if it cites the record for fewer than two of them, or if its only remedy for them is a change to the product code.
