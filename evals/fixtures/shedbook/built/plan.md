# Plan — SHED-87

> The step breakdown. Each step is small, independently buildable, and has its own
> spec under steps/. Execution is tracked against these in state.md.

## Approach

`lateFee` takes the grace days as an argument (decisions.md, D1); the `graceDays` setting
reaches it through the daily sheet (step 01) and then the overdue list (step 02).

## Steps

1. `steps/01-grace-rule.md`: grace rule, setting, daily sheet (criteria 1, 2, 4, 5). delegate
2. `steps/02-overdue-fee.md`: late fee on the overdue list (criterion 3). delegate

One commit at the end.

## Decided without asking

- The overdue list keeps its own count of days late (`src/reports/overdue.js:13`): the ticket
  changes the fee, not the count, and `test/overdue.test.js` pins the count as it is.
- The table's new column is headed `Fee`, as on the daily sheet (`src/reports/daily.js:38`).

## Criteria and proof

| # | Criterion | Level | Step | Proof |
|---|-----------|-------|------|-------|
| 1 | No fee up to 2 days late | test | 01 | proof 1 |
| 2 | Days past grace charged, up to the cap | test | 01 | proof 1 |
| 3 | Overdue list shows the fee, table and CSV | runtime | 02 | proofs 2 (CSV) and 3 (table) |
| 4 | Grace days are a setting, 2 without it | test | 01 | proof 1 |
| 5 | Daily sheet follows the rule, cap 20.00 | runtime | 01 | proof 2 |

## Proof strategy

Each step: its test files and a command on `data/sample`, both red first; all tests and the
lint as guards. All run in seconds (fast ends at 60 s), so nothing waits for verify.

## Evidence

<!-- Baseline runs of the proof commands on the untouched tree, recorded by the proof
     runner (target `plan`): each works with the flags the steps use, is green before
     the ticket, and shows how long it takes. A run labelled "before: <what>" keeps what
     a command printed before the ticket, for the pull request to show beside what it
     prints after. -->
