# Step 01 — Grace period in the fee rule, the setting and the daily sheet

- Status: todo
- Executor: delegate
- Spec: late fees are charged only for the days past a grace period, set by the `graceDays`
  setting (default 2), and the daily sheet follows it. Calendar days. The 20.00 cap and the
  "Days late" values stay as they are. The overdue report and the `loans` command are out of
  scope (overdue is step 02). No handling of bad categories or due days.

## Changes

- `src/domain/fees.js:19-23`: `lateFee(loan, item, asOf, graceDays)` charges
  `max(0, daysLate - graceDays)` days, capped. `graceDays` is required: throw `RangeError` when
  it is not a whole number of 0 or more (no default in the domain). Update the doc comment.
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

Approved by the developer, {{today}}. Review findings:
- Proof, `test/fees.test.js:78` (the unknown-category test no longer checked the error type):
  fixed.
- Standards, the "whole number of 0 or more" check written twice (`src/domain/fees.js:21`,
  `src/store/settings.js:21`): accepted (one line, a different error in each place).
