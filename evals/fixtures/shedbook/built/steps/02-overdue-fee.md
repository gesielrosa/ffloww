# Step 02 — Late fee on the overdue list

- Status: todo
- Executor: delegate
- Spec: `report overdue` shows each loan's late fee as of the report's day, in the table and
  the CSV, under the grace rule of step 01. Every loan past its due date stays listed; within
  grace the fee is 0.00. Do not change how the list is filtered or sorted, or how it counts days
  late. No handling of bad categories or due days.

## Changes

- `src/reports/overdue.js`: `overdueRows(data, today, graceDays)`; each row gets `feeCents`
  from `lateFee` (follow `src/reports/daily.js:22`).
  - `renderTable(rows, today, settings)`: column `Fee` after `Days late`, right-aligned, with
    `settings.currency` (follow `daily.js:36-42`).
  - `renderCsv`: column `fee` last (`...,contact,fee`), no currency symbol (`daily.js:63`).
- `src/cli/main.js:29-30`: pass `settings.graceDays` and `settings`.
- `README.md:33-36`: the overdue list shows the fee.
- Tests: `test/overdue.test.js` (pass grace 2; `feeCents` in the row object; table and CSV
  expectations; a loan within grace listed with 0.00); `test/cli.test.js` CSV header and rows.

Sample day 2026-11-16, expected fees: L-0395 20.00, L-0398 1.25, L-0402 0.50, L-0404 0.00,
L-0406 0.00.

## Proof

1. `node --test test/overdue.test.js test/cli.test.js` — red first
2. `node bin/shedbook.js report overdue --format csv --data data/sample --today 2026-11-16 | grep -x 'L-0398,Sandy Paper,Hand saw,2026-11-09,7,[^,]*,1.25'` — red first
3. `node bin/shedbook.js report overdue --data data/sample --today 2026-11-16 | grep -E '^Jack Hammer +Cement mixer +2026-11-04 +12 +\$20\.00 '` — red first
4. `node --test test/*.test.js`
5. `node scripts/lint.js`

## Evidence

## Gate

Approved by the developer, {{today}}. Review findings:
- Proof, `src/cli/main.js:29` (no test showed the overdue list following `graceDays`): fixed,
  with a test in `test/cli.test.js`.
- Standards, the `money` helper repeated (`src/reports/overdue.js:35`, as in `daily.js`):
  accepted (one line; the step said to follow `daily.js`).
