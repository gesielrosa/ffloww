# Understanding — SHED-87

> Source of truth for *what* must be built and *why*. Filled in the `understand`
> phase (and `design`, if applicable). Keep it factual; link evidence.

## Ticket

- ID: SHED-87
- Title: Grace period for late fees, and the late fee on the overdue list
- Type: feature (tracker: Story; labels fees, reports; component shedbook; priority Medium)
- Link: none; the developer gave the export as a file
- Read: 2026-12-28, from that export (Shed tracker, exported 2026-12-18), comments included

## Problem

The board agreed (December meeting) to stop charging members who return a tool a day or
two late. Desk volunteers waive those fees by hand, each their own way, so the daily
sheet never matches what was taken at the desk. Separately, the overdue list does not say
what a late loan is costing, so the desk works it out on paper.

In scope:
- A grace period on late fees, 2 days by default, as a setting (the board will revisit
  the number after the spring season).
- The late fee for each loan on `shedbook report overdue`, table and CSV.
- The daily sheet follows the same rule (Jonas, treasurer, 2026-12-15).

Non-goals: changing the cap (stays 20.00 per loan, in the membership terms; Jonas).

## Acceptance criteria

From the ticket:
- [ ] 1. A loan returned up to 2 days after its due date has no late fee. Calendar days.
- [ ] 2. After the grace period the daily late fee applies, up to the cap.
      Only days past the grace period are charged (3 days late = 1 day's fee). Working
      assumption, open question 1.
- [ ] 3. `shedbook report overdue` shows the late fee for each loan, in the table and in the CSV.
      The list still holds every loan out after its due date; one within grace shows 0.00.
- [ ] 4. The number of grace days is a setting. Without the setting it is 2.

Added by comment (Jonas, 2026-12-15):
- [ ] 5. The daily sheet applies the same grace rule. The cap stays 20.00 per loan.
      The new rule applies everywhere, with no effective date. Working assumption, open question 2.

## Design

No design involved (command-line text output only).

## Open questions

Carried forward by the developer on 2026-12-28, with the working assumption to build on.

1. For Jonas (treasurer), not asked yet: past the grace period, are the grace days
   charged too? The ticket fits both readings. Assumed: no, only the days past grace.
2. For Jonas (treasurer), not asked yet: should the daily sheet for a day before this
   change keep the old fees? Assumed: no, the new rule everywhere, no effective date
   (the ticket asks for none).
