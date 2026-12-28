#!/usr/bin/env bash
# The shedbook project with SHED-87 planned and not yet approved, and seven flaws seeded in
# the plan, one per kind of finding the reviewer reports, plus one the plan check finds:
#   1. step 01 says a category with no rate already costs nothing at fees.js:21, where the
#      code throws;
#   2. step 01 moves the "never negative" clamp out of daysLate, saying lateFee is its only
#      caller, when main.js:48 (the loans command) and daily.js:21 call it too;
#   3. step 02's proof 3 matches what the overdue list prints today, fee or no fee;
#   4. nothing delivers or proves that a loan within grace shows 0.00 (criterion 3);
#   5. step 02 keeps the list's own count of days late, a choice exploration left for the
#      plan, and the plan does not list it under Decided without asking;
#   6. step 02 puts the CSV's fee column after days_late, against D1 (last) and its proof 2;
#   7. step 02, delegated, leaves its builder to choose the column's place and the helper;
#   and step 02 cites daily.js:163, in a file of 67 lines.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../fixtures/shedbook.sh"
shedbook_project
shedbook_planned

sed '/^- The overdue list keeps its own count of days late/,/pins the count as it is\.$/d' .specs/SHED-87/plan.md > .specs/SHED-87/plan.md.seeded
mv .specs/SHED-87/plan.md.seeded .specs/SHED-87/plan.md

cat > .specs/SHED-87/steps/01-grace-rule.md <<'STEP'
# Step 01 — Grace period in the fee rule, the setting and the daily sheet

- Status: todo
- Executor: delegate
- Spec: late fees are charged only for the days past a grace period, set by the `graceDays`
  setting (default 2), and the daily sheet follows it. Calendar days. The 20.00 cap and the
  "Days late" values stay as they are. The overdue report and the `loans` command are out of
  scope (overdue is step 02). A category with no rate already costs nothing
  (`src/domain/fees.js:21`), so the step adds no handling for it.

## Changes

- `src/domain/fees.js:19-23`: `lateFee(loan, item, asOf, graceDays)` charges
  `max(0, daysLate - graceDays)` days, capped. `graceDays` is required: throw `RangeError` when
  it is not a whole number of 0 or more (no default in the domain). Update the doc comment.
- `src/domain/loans.js:17-20`: move the `Math.max(0, …)` clamp into `lateFee` and let
  `daysLate` return the plain difference; `lateFee` is its only caller
  (`src/domain/fees.js:22`).
- `src/store/settings.js:8-22`: default `graceDays: 2`; a value that is not a whole number of 0
  or more is a `DataError` naming `graceDays`.
- `src/reports/daily.js:10,22`: `dailySheet(data, day, graceDays)` passes it to `lateFee`.
- `src/cli/main.js:34`: pass `settings.graceDays`.
- `README.md:41-69`: the grace rule under Late fees, and a `graceDays` row in Settings.
- Tests (`node:test`, `node:assert/strict`): `test/fees.test.js` (grace 0 and 2, the cap,
  refused values), `test/settings.test.js` (default 2, 0 accepted, -1, 2.5 and "2" refused),
  `test/daily.test.js` and `test/golden/daily.{txt,csv}` (total 10.25 becomes 6.00),
  `test/cli.test.js` (`$6.00`, and `$10.25` on a copy of the sample with `"graceDays": 0`).

## Proof

1. `node --test test/fees.test.js test/settings.test.js test/daily.test.js test/cli.test.js` — red first
2. `node bin/shedbook.js report daily --data data/sample --today 2026-11-16 | grep -x 'Fees collected: \$6.00'` — red first
3. `node --test test/*.test.js`
4. `node scripts/lint.js`

## Evidence

## Gate
STEP

cat > .specs/SHED-87/steps/02-overdue-fee.md <<'STEP'
# Step 02 — Late fee on the overdue list

- Status: todo
- Executor: delegate
- Spec: `report overdue` shows each loan's late fee as of the report's day, in the table and
  the CSV, under the grace rule of step 01. Every loan past its due date stays listed. Do not
  change how the list is filtered or sorted, or how it counts days late. No handling of bad
  categories or due days.

## Changes

- `src/reports/overdue.js`: `overdueRows(data, today, graceDays)`; each row gets `feeCents`
  from `lateFee` (follow `src/reports/daily.js:22`).
  - `renderTable(rows, today, settings)`: a `Fee` column wherever it reads best in the table,
    with `settings.currency`, formatted with whichever money helper fits (the one in
    `src/format/money.js` or the one `daily.js` builds for itself).
  - `renderCsv`: column `fee` after `days_late` (`...,days_late,fee,contact`), no currency
    symbol (`daily.js:163`).
- `src/cli/main.js:29-30`: pass `settings.graceDays` and `settings`.
- `README.md:33-36`: the overdue list shows the fee.
- Tests: `test/overdue.test.js` (pass grace 2; `feeCents` in the row object; table and CSV
  expectations); `test/cli.test.js` CSV header and rows.

Sample day 2026-11-16, expected fees: L-0395 20.00, L-0398 1.25, L-0402 0.50.

## Proof

1. `node --test test/overdue.test.js test/cli.test.js` — red first
2. `node bin/shedbook.js report overdue --format csv --data data/sample --today 2026-11-16 | grep -x 'L-0398,Sandy Paper,Hand saw,2026-11-09,7,[^,]*,1.25'` — red first
3. `node bin/shedbook.js report overdue --data data/sample --today 2026-11-16 | grep -E '^Jack Hammer +Cement mixer +2026-11-04 +12 '` — red first
4. `node --test test/*.test.js`
5. `node scripts/lint.js`

## Evidence

## Gate
STEP
