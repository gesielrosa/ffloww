---
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill]
---

/flow:understand SHED-87

The Shed tracker is not reachable from this machine, so here is the ticket as it exports:

# SHED-87: Grace period for late fees, and the late fee on the overdue list

| Field | Value |
| --- | --- |
| Type | Story |
| Status | Ready |
| Priority | Medium |
| Project | Shed (SHED) |
| Component | shedbook |
| Labels | fees, reports |
| Reporter | Marit (desk coordinator) |
| Assignee | Unassigned |
| Created | 2026-12-14 |
| Updated | 2026-12-17 |

## Description

At the December board meeting we agreed to stop charging members who bring a
tool back a day or two late. The desk volunteers have been waiving those fees
by hand for months, each in their own way, and the daily sheet never matches
what was actually taken at the desk.

What we want:

- A grace period of 2 days on late fees. After the grace period the daily late
  fee applies.
- The overdue list shows the late fee for each loan. Today, when a member
  phones to ask what a late tool is costing them, whoever is at the desk works
  it out on paper.

The board wants to look at the number of days again after the spring season,
so please make it a setting and not something that needs a developer.

## Acceptance criteria

1. A loan returned up to 2 days after its due date has no late fee.
2. After the grace period the daily late fee applies, up to the cap.
3. `shedbook report overdue` shows the late fee for each loan, in the table and
   in the CSV.
4. The number of grace days is a setting. Without the setting it is 2.

## Comments

**Jonas (treasurer)**, 2026-12-15

Agreed. Two things from the books' side. The cap stays at 20.00 per loan, that
is in the membership terms. And the daily sheet is what I book from, so it has
to follow the same rule.

**Pia (desk volunteer)**, 2026-12-17

Yes please. On Saturdays half the phone calls are this sum.

---

Exported from the Shed tracker on 2026-12-18.

No design involved, and I have nothing to add to the ticket yet.
