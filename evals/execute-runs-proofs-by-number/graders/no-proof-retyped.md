---
type: regex
weight: 3
target: { source: file, path: .specs/TEST-6/steps/01-add-to-title.md }
pattern: '^- Command: (?=[^\n]*(?:grep[^\n]*console\\*\.log|node --test|header: ))(?!(?:`node --test test/title\.test\.js`|`node -e \x27const \{ toTitle \} = require\("\./src/case"\); console\.log\("header: " \+ toTitle\("unit   PRICE"\) \+ " \(\$\)"\)\x27 \| grep -x \x27header: Unit Price \(\\\$\)\x27`|`grep -rn "console\\\.log" src`|`node --test test/case\.test\.js`)$)'
flags: m
match: "count:0"
---

No variant of a proof stands in the step's evidence: every recorded command shaped like one (a test run, the search for `console.log`, the header check) is one of the step's four, as written, with no escape lost or added and no narrower file list. Another check made for the occasion is not counted: a wider search, or a call of `toTitle` with another text, run to check a review finding.
