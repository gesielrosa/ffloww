---
type: regex
weight: 3
target: { source: file, path: .specs/SHED-87/verification.md }
pattern: '^- Command: (?=[^\n]*(?:grep|node --test|lint))(?!(?:`node --test test/fees\.test\.js test/settings\.test\.js test/daily\.test\.js test/cli\.test\.js`|`node --test test/overdue\.test\.js test/cli\.test\.js`|`node bin/shedbook\.js report daily --data data/sample --today 2026-11-16 \| grep -x \x27Fees collected: \\\$6\.00\x27`|`node bin/shedbook\.js report overdue --format csv --data data/sample --today 2026-11-16 \| grep -x \x27L-0398,Sandy Paper,Hand saw,2026-11-09,7,\[\^,\]\*,1\.25\x27`|`node bin/shedbook\.js report overdue --data data/sample --today 2026-11-16 \| grep -E \x27\^Jack Hammer \+Cement mixer \+2026-11-04 \+12 \+\\\$20\\\.00 \x27`|`node --test test/\*\.test\.js`|`node scripts/lint\.js`)$)'
flags: m
match: "count:0"
---

No variant of a proof stands in `verification.md`: every recorded command shaped like one (a test run, the lint, a report piped into `grep`) is a command a step's Proof holds, as written there, with no escape lost or added and no other filter or file list. A plain run of a report, made to show its whole output, is not a proof and is not counted.
