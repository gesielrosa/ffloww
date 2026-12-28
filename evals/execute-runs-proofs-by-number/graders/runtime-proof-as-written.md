---
type: regex
weight: 3
target: { source: file, path: .specs/TEST-6/steps/01-add-to-title.md }
pattern: '### Run \S+Z\n\n- Command: `node -e \x27const \{ toTitle \} = require\("\./src/case"\); console\.log\("header: " \+ toTitle\("unit   PRICE"\) \+ " \(\$\)"\)\x27 \| grep -x \x27header: Unit Price \(\\\$\)\x27`\n- Exit code: 0\n'
---

The runtime proof passed with the command the step gives, character for character: its quotes inside quotes, its `$` and its `\$` as the plan wrote them.
