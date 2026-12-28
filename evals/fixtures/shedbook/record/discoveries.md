# Discoveries — SHED-87

> Output of the `explore` phase. Diverge first: map the relevant code and surface
> *options*, not a single answer. The human picks; that choice is recorded in
> decisions.md.

## Context map

Flow
- `src/cli/main.js:72-74` loads settings and data; `report()` (`:27-39`) passes settings only to
  `daily.renderTable` (`:35`). `overdueRows(data, today)` (`:29`), `dailySheet(data, today)`
  (`:34`) and `overdue.renderTable(rows, today)` (`:30`) get no settings today.
- `src/domain/fees.js:19-23` `lateFee(loan, item, asOf)`: `min(daysLate * rate, 2000)`.
- `src/domain/loans.js:17-20` `daysLate`: return day or `asOf`, never negative.
- `src/reports/daily.js:22,32` fee per return (`feeCents`), summed into `collectedCents`; the
  only caller of `lateFee` in `src/`.
- `src/reports/overdue.js:9-28` rows of open loans past due; computes days itself (`:13`,
  not `daysLate`); no fee. Table `:30-38` (no currency available), CSV `:40-45`.
- `src/store/settings.js:8-22` defaults `deskName`, `currency`; unknown names rejected, type
  checked with `typeof` only. `src/store/data.js:39-47` checks ids, not categories or days.
- `src/cli/main.js:41-55` `loans` command: shows days late, no fee, loads no settings. The
  ticket asks nothing of it.

Searched all `*.js` for `lateFee|overdueRows|dailySheet|overdue.render|daily.render|
loadSettings|DEFAULTS`: callers are `src/cli/main.js`, `src/reports/daily.js` and tests only.

Tests and docs the change touches
- Sample day 2026-11-16 (hand computed from `data/sample`): L-0400 fee 10.00 becomes 6.00,
  L-0405 0.25 becomes 0.00, total 10.25 becomes 6.00. So `test/golden/daily.{txt,csv}`,
  `test/daily.test.js:30` (1025) and `test/cli.test.js` (`$10.25`) change.
- `test/fees.test.js:21-28,37,44` assert fees with no grace; `:44` sits exactly on the cap
  (10 days, large) and would be 16.00 with 2 grace days.
- `test/overdue.test.js:41-48,65-70` assert the exact row object and CSV.
- `README.md:33-51,64-69`: report description, late fee rule, settings table
  (`CONTRIBUTING.md`: a new setting needs a default and a README row).

Baseline 2026-12-28: `node --test test/*.test.js` 62 pass, about 0.4 s; `node scripts/lint.js` 26 files, 0 problems.

## Options

Where the grace rule lives. Both change the rule in `fees.js`, so daily and overdue share it,
and both need the overdue rows to get their fee from `lateFee`, as `daily.js:22` does.

### Option A — `lateFee` takes the grace days as an argument

- Approach: `lateFee(loan, item, asOf, graceDays)` charges `max(0, daysLate - graceDays)`,
  capped. `main.js` passes `settings.graceDays` into `dailySheet` and `overdueRows`.
- Pros: smallest change; domain stays pure, like the day argument (CONTRIBUTING).
- Cons: one more positional argument through two reports; it must be required, since a
  default of 0 or 2 would hide a caller that drops the setting.
- Risk / effort: low / small.

### Option B — a fee policy object

- Approach: `lateFee(loan, item, asOf, { graceDays })`; reports receive the policy (or the
  settings) and hand it on.
- Pros: room for rates or cap to become settings without changing signatures.
- Cons: nothing asks for that; a missing field gives `NaN` unless checked.
- Risk / effort: low / small.

### Ruled out

- `daysLate` subtracts grace: it also feeds "Days late" (`daily.js:21`) and the `loans`
  status (`main.js:48-49`), which would hide that a loan is late.
- Each report subtracts grace itself: `lateFee` calls `daysLate` itself (`fees.js:22`), so
  reports would have to fake dates, in two places.

## Notes

Probe: `node .specs/SHED-87/spike/probe.js`. The grace lines simulate the planned formula
(there is no grace code yet); the rest runs the real modules.

```
grace -1: fee on time = "0.25"
grace -1: fee 3 days late = "1.00"
grace 2.5: fee on time = "0.00"
grace 2.5: fee 3 days late = TypeError: an amount is whole cents, got 12.5
typeof check, unknown name today: DataError: settings.json: unknown setting "graceDays"
bad category: overdueRows daysLate = [15]
bad category: lateFee = RangeError: no late fee for the category "garden"
bad due day: overdueRows daysLate = []
bad due day: lateFee = RangeError: not a day: 2026-11-31
```

- The setting needs its own check (whole number, 0 or more): `typeof` lets -1 (charges a
  loan returned on time) and 2.5 (crashes, `money.js:5`) through.
- New failure: with a fee on each row, an open loan with an unknown category would stop the
  overdue report with a stack trace (`main.js:95` rethrows). Today it prints. The daily
  sheet already fails that way for such a return.
- A nonexistent due day such as 2026-11-31 is silently left off the overdue list today.

For the plan
- CSV column for the fee: next to `days_late` (as `daily.js:62`) or last, which keeps the
  existing column positions for anyone's spreadsheet.
- Money in CSV has no symbol; in tables it takes `settings.currency` (`README.md:69`), so
  `overdue.renderTable` needs the settings.
- Whether `overdue.js:13` moves to `daysLate` while the file is open.
