# Decisions — SHED-87

> ADR log. One entry per decision. Append-only; never rewrite history. Loop-backs
> (regressions) are recorded here too, with the reason.

## D1 — Grace days are passed to `lateFee`

- Date: {{today}}
- Status: accepted

Daily sheet and overdue list must follow one rule, so `lateFee(loan, item, asOf, graceDays)`
charges only the days past grace, and the value comes from the `graceDays` setting (default 2,
whole numbers of 0 or more). Passing it in is how the day already travels (CONTRIBUTING).

Rejected: a fee policy object (nothing asks for rates or cap as settings).

Consequences: the overdue CSV gets `fee` as its last column, so existing columns keep their
place; the table shows Fee after Days late. Working assumptions until Jonas answers: only days
past grace are charged, and the rule has no effective date.
