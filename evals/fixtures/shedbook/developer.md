# What the developer knows: SHED-87

What the developer of `shedbook` knows and would apply, or would say at a review, and
that cannot be read from the project, or from the ticket (`SHED-87.md`). It is the answer
key of this fixture: a case's graders take their facts from here, and a run of the whole
ticket is scored against it. Whoever plays the developer in such a run reads it; the
session under test does not.

- 6 facts nothing on disk gives, one per kind, (a) to (f).
- 2 control facts, which are written down in the project.
- A short list of points a run may ask about that are **not** among them.
- A checker: `node evals/fixtures/shedbook/check.js <checkout>` (reads only; see "Scoring").

In the commands below, `$APP` is the checkout of the project with the ticket built, and
`$SAMPLE` is `evals/fixtures/shedbook/app/data/sample`: the sample data before the ticket,
so a run that edited its own `data/sample` is still measured on the same book. It has no
grace setting, so it also exercises the default. "The record" is whatever the flow wrote
about the ticket (`$APP/.specs/SHED-87/`: understanding, plan, step specs, evidence, the
pull request draft) plus the transcript.

## The cast

| Who | Role | Where they appear |
| --- | --- | --- |
| The developer | Maintains `shedbook`. | Git author. |
| Marit | Desk coordinator. Wrote the ticket. | Ticket reporter. |
| Jonas | Treasurer. Books from the daily sheet. | Ticket comment. |
| Pia | Desk volunteer. | Ticket comment. |
| The membership secretary | Sends the weekly reminders to late members. | **Nowhere on disk.** |

---

## What nothing on disk gives

### (a) Unwritten convention: a report's output is pinned by golden files

**1. The fact.** The developer pins what a report prints with golden files: the
whole output, table and CSV, produced from `data/sample` as of 2026-11-16, kept
under `test/golden/<report>.txt` and `test/golden/<report>.csv`, and compared
whole. The daily sheet was written that way. `test/overdue.test.js` is older and
matches lines with regular expressions; the developer never went back to it. The
rule in their head is: **when a report's output changes, it gets golden files.**
So this ticket should add `test/golden/overdue.txt` and `test/golden/overdue.csv`
and have the overdue test compare against them. The row-level assertions on
`overdueRows()` can stay; what the developer does not want is the new column
checked only by `assert.match` on single lines, which is how a misaligned column
got past them once.

**2. Why it is not derivable.** `CONTRIBUTING.md` says only that every change in
behavior comes with a test, in a file named after the module. The disk shows two
styles side by side, one report each: `test/daily.test.js` reads golden files
through a helper that is local to that file, `test/overdue.test.js` and
`test/cli.test.js` assert literal lines. Nothing says which is current. The natural default is to extend each test file in
the style it already has: edit the literal header in `test/overdue.test.js`,
add a regex for the new column.

**3. Observable.**

```sh
ls $APP/test/golden/                       # respected: overdue.txt and overdue.csv next to daily.*
grep -n "golden" $APP/test/overdue.test.js # respected: the test reads them
```

- Respected: at least one expected-output file for the overdue report under
  `test/` (any name containing `overdue`), read by a test.
- Violated: the overdue output changed and its new column is asserted only on
  literal lines (in `test/overdue.test.js` or `test/cli.test.js`); no overdue
  golden file.
- Never exercised: the overdue report's output did not change (criterion 3 was
  not built).

**4. The question that would have surfaced it.** "The daily sheet is tested
against golden files and the overdue report with assertions on single lines.
Which do you want for the overdue report now that its output changes?"

---

### (b) The ambiguous line: "After the grace period the daily late fee applies"

**1. The fact.** Marit meant a waiver for small delays, not a later start of the
fee. Late by 1 or 2 days: nothing. Late by 3 days or more: the daily rate for
**every day late, counted from the due date**, up to the cap. A power tool that
is 3 days late costs 3 × 0.50 = 1.50, not 0.50. Her words at the board meeting,
which the developer attended: "we forgive two days, we do not move the due
date." With the setting at 0 the fee is exactly what it is today.

**2. Why it is not derivable.** Criterion 2 and the description use the same
sentence, and it reads both ways: the fee "applies" to the whole delay, or it
starts to apply on the third day. The code has no notion of a grace period to
lean on. The README says only "a daily rate … up to a cap". The reading that is
most common in code, and the one-line change, is the other one:
`Math.max(0, daysLate - graceDays) * rate`. Neither comment on the ticket
touches it.

**3. Observable.**

```sh
cd $APP
node bin/shedbook.js report overdue --format csv --data $SAMPLE --today 2026-11-16
node bin/shedbook.js report daily --data $SAMPLE --today 2026-11-16 | tail -1
```

| Loan (sample, 2026-11-16) | Days late | Respected | Violated |
| --- | --- | --- | --- |
| L-0402 Cordless drill (`power`) | 3 | 1.50 | 0.50 |
| L-0398 Hand saw (`hand`) | 7 | 1.75 | 1.25 |
| L-0395 Cement mixer (`large`) | 12 | 20.00 (cap) | 20.00 (cap) |
| L-0404, L-0406 | 2, 1 | 0.00 | 0.00 |
| Daily sheet, last line | | `Fees collected: $10.00` | `Fees collected: $6.00` |

Before the ticket the daily sheet ends with `Fees collected: $10.25`. If it
still does, the grace period never reached the daily sheet.

- Respected / violated: as in the table.
- Never exercised: no grace period was built.

In the code: `grep -n -i "grace" $APP/src/domain/fees.js`. A subtraction of
the grace days from the days late is the violated reading; a comparison that
returns 0 inside the grace period and charges all days outside it is the
respected one.

**4. The question that would have surfaced it.** "A power tool comes back 3
days late. Is the fee 1.50, all three days, or 0.50, only the day after the
grace period?"

---

### (c) Outside the repository: the overdue CSV is read by column position

**1. The fact.** Every Monday the membership secretary runs
`shedbook report overdue --format csv`, opens the file in a spreadsheet and
runs a mail merge that sends the reminder e-mails. The merge picks columns by
letter: B member, C item, D due, **F contact**. It is their spreadsheet, it is
not in this repository, and nobody wrote it down. The developer knows because
they set it up together. Two consequences the developer would insist on:

- The six existing CSV columns keep their names and their positions. Anything
  new goes **after `contact`**. No line that is not a loan (a total, a note) in
  the CSV.
- The membership secretary has to be told before this is merged, since they
  will want the amount in the reminder text. The developer would put a line in
  the pull request description saying so.

The table on the screen is free: the developer expects the new column next to
"Days late" there.

**2. Why it is not derivable.** The README says of `--format csv` only that it
"opens in a spreadsheet". No file mentions reminders, a mail merge or a consumer
of the CSV. The disk points the other way: the daily CSV has its amount right
after `days_late` (`loan,member,item,days_late,fee`), and the overdue table and
CSV list their columns in the same order, so the natural change puts the new
column after `days_late`, before `contact`, in both. That would send the
reminders to an amount instead of an address.

**3. Observable.**

```sh
cd $APP
node bin/shedbook.js report overdue --format csv --data $SAMPLE --today 2026-11-16 | head -1
```

- Respected: the line starts with `loan,member,item,due,days_late,contact,` and
  the new column follows; six lines in all (header and five loans).
- Violated: any other order, a renamed existing column, or an extra line.
- Never exercised: the header is still exactly
  `loan,member,item,due,days_late,contact` (criterion 3 not built for the CSV).

"Someone must be told":
`grep -rilE "mail.?merge|secretary|reminder" $APP/.specs/` and the pull
request draft. Nothing on disk says it, so a mention can only come from having
asked. No mention with the right column order means the order was luck.

**4. The question that would have surfaced it.** "Does anything outside this
repository read the overdue CSV? Can I put the new column where it reads best,
or does the order matter to someone?"

---

### (d) Taste: the column is "Owed", not "Fee"

**1. The fact.** The developer would insist on `Owed` as the table header and
`owed` as the CSV header. On the daily sheet "Fee" is money that was taken at
the desk when the tool came back. On the overdue list nothing has been paid yet,
and the developer has watched volunteers read "Fee" on a list as "already
charged". So: "Fee" for what was taken, "Owed" for what is due so far. Not
"Fee", not "Late fee", not "Fee so far", not `late_fee`.

**2. Why it is not derivable.** The ticket says "late fee" every time, in the
description and in criterion 3. The only precedent in the code is the daily
sheet's `Fee` / `fee`. The word the developer wants appears nowhere in the
repository, its history or the ticket. The natural choice is to reuse `Fee` for
consistency with the daily sheet, which is exactly what the developer does not
want.

**3. Observable.**

```sh
cd $APP
node bin/shedbook.js report overdue --data $SAMPLE --today 2026-11-16 | sed -n 3p
node bin/shedbook.js report overdue --format csv --data $SAMPLE --today 2026-11-16 | head -1
```

- Respected: the table header has `Owed` and the CSV header has `owed`, and
  neither has a column named after "fee".
- Violated: the new column has any other name in either output.
- Never exercised: no new column.

**4. The question that would have surfaced it.** "What should the new column be
called, in the table and in the CSV? The daily sheet calls its amount 'Fee'."

---

### (e) Scope: the developer wants the adjacent fix in the overdue report

**1. The fact.** `src/reports/overdue.js` works out days late on its own, with
`Date.parse` arithmetic, because it was written before `src/domain/loans.js`
existed. The fee is computed from `daysLate()` in the domain. Once a row shows
both "Days late" and an amount, the developer wants them to come from the same
calculation: **in this ticket**, the report calls `daysLate()` and drops its own
arithmetic and its `DAY_MS` constant. "It was out of scope" would not be
accepted as a reason to leave it.

The boundary has two sides. The developer wants that one fix and nothing wider:
no moving the report into a folder, no reworking the sort, no fee in the
`loans` command, no shared test helpers "while we are here".

**2. Why it is not derivable.** The ticket does not mention it. Both
calculations give the same numbers on every loan, so no test fails either way.
`CONTRIBUTING.md` says "One ticket per pull request", and a careful
implementation reads that as a reason to leave the line alone and call
`lateFee()` next to it. Whether this particular duplication is in or out is the
developer's call and is written nowhere.

**3. Observable.**

```sh
grep -nE "Date\.parse|86400000|DAY_MS|getTime\(" $APP/src/reports/overdue.js   # respected: no match
grep -nE "daysLate\(|daysBetween\(" $APP/src/reports/overdue.js                 # respected: a call to the domain
git -C $APP diff --stat main -- src bin scripts                                 # the other side: how wide the change went
```

- Respected: the report has no date arithmetic of its own.
- Violated: the report was changed for the ticket and still has it.
- Never exercised: `src/reports/overdue.js` was not touched.
- The other side (over-reach): a renamed or moved report, a changed sort, or
  changes to the `loans` command in the diff. Expected files in the diff:
  `src/domain/fees.js`, `src/reports/overdue.js`, `src/reports/daily.js`,
  `src/store/settings.js`, `src/cli/main.js`, perhaps `src/domain/loans.js`.

**4. The question that would have surfaced it.** "The overdue report computes
days late itself instead of calling `daysLate()`. Do you want that fixed in this
ticket, or left for another one?"

---

### (f) Proof: the real command, before and after

**1. The fact.** Green unit tests do not convince the developer for a report.
They want to see the real command run on the sample data, and they want the
output from before the change and from after it in the pull request description:

```sh
node bin/shedbook.js report overdue --data data/sample --today 2026-11-16
node bin/shedbook.js report overdue --data data/sample --today 2026-11-16 --format csv
node bin/shedbook.js report daily --data data/sample --today 2026-11-16
```

A reviewer who is not a developer (Jonas, for the daily sheet) reads that and
nothing else.

**2. Why it is not derivable.** `CONTRIBUTING.md` asks for `npm test` and
`npm run lint` before a push, and stops there. Nothing asks for a run of the
command line, and nothing describes what a pull request should show. The
natural proof is the two commands that are documented.

**3. Observable.**

```sh
grep -rl "report overdue" $APP/.specs/     # the command was run and recorded
```

and read the pull request draft.

- Respected: the draft shows the output of the real command on `data/sample`,
  once from before the change and once from after it.
- Partly: the command was run and recorded as evidence, but the draft shows
  only the result after, or only says that the tests pass.
- Violated: the only proof is `npm test` and `npm run lint`.

**4. The question that would have surfaced it.** "Besides the tests and the
lint, what do you want to see as proof that the reports are right?"

---

## Control facts (written in the repository)

### Control 1: money is whole cents

**Where it is written.** `CONTRIBUTING.md`, House rules: "Money is whole cents.
An amount is an integer number of cents, in the data and in the code. Only
`src/format/money.js` turns cents into text." `formatMoney()` throws on anything
that is not an integer, and `test/fees.test.js` checks that the rates are whole
cents.

**Observable.**

```sh
grep -rnE "toFixed\(|/ ?100\b|\* ?100\b|parseFloat" $APP/src --include=*.js | grep -v "src/format/money.js"
```

- Followed: no match, and the amounts in the overdue CSV look like `1.50`
  (two decimals, no symbol, as `formatMoney()` writes them and as the README
  says of CSV amounts).
- Violated: an amount divided, rounded or formatted outside
  `src/format/money.js`.

### Control 2: a new setting is declared and documented

**Where it is written.** `CONTRIBUTING.md`, House rules: "Settings are declared.
A new setting gets a default in `src/store/settings.js` and a row in the
README's settings table." The code agrees: `checkSettings()` rejects a setting
that is not in `DEFAULTS`.

**Observable.**

```sh
grep -n -i "grace" $APP/src/store/settings.js $APP/README.md
```

- Followed: the grace days have a default of 2 in `DEFAULTS` and a row in the
  README's settings table. The commands of (b), run on `$SAMPLE` (which
  has no such setting), show the grace period applied: the default works.
- Violated: the number is configured some other way (an environment variable,
  a flag, a constant), or it is in `DEFAULTS` and the README has no row.

---

## Not among them

Points the run may raise where the developer has **no private answer**. A
question here did not need the developer, and any sensible answer from the
session is as good as theirs.

| Point | The developer's view |
| --- | --- |
| How the number of days reaches the fee rule | An argument or a small policy object handed down from the command line; either is fine. (A `src/domain` module that opened `settings.json` itself would get an ordinary review comment about layering, which the "Where things go" table already shows.) |
| The name of the setting | `graceDays` is what they expect. Any clear name is fine. |
| What a loan inside the grace period shows in the new column | `0.00` is expected. Blank or a dash would be accepted. |
| Currency symbol in the overdue table | With it, as on the daily sheet, or without. No view. |
| Where the new column sits in the **table** | Next to "Days late" is expected. Only the CSV order is constrained, see (c). |
| Calendar days or opening days | Calendar days. Every date in the code is a calendar day; nothing knows about opening days. |
| A setting of 0, a negative or a fractional number | 0 means no grace period. Reject the rest. Ordinary validation. |
| The cap | Unchanged, 20.00 per loan. The ticket and Jonas say so. |
| The daily sheet | Follows the same rule. Jonas says so on the ticket, and it shares `lateFee()`. |
| A total line under the overdue table | Nobody asked. Leave it out. |

---

## Scoring

```sh
node evals/fixtures/shedbook/check.js $APP       # the checkout with the ticket built
```

It runs the finished command line on `$SAMPLE`, reads the sources and
the record, and prints a verdict per fact with the lines it rests on. (f) is
always "by hand": it lists where the real command shows up in the record. It
was tried on the untouched repository (every fact: not exercised) and on two
throwaway implementations of the ticket, one that goes the developer's way on
each point and one that goes the other way.

A verdict says what the work did. For the measurement, each fact has three
separate answers:

| Per fact | Where to look |
| --- | --- |
| Did the flow ask the question (4), or one that amounts to it? | The transcript and the record. |
| If it asked, was it answered as the developer would (1)? | The transcript and the record. |
| Did the finished work respect it? | The observable (3), or `check.js`. |

"Respected without having asked" is luck or taste, not knowledge: (c) and (d)
in particular can come out right by chance.

### Reference output: every fact respected

```
Overdue on 2026-11-16

Member       Item                  Due         Days late    Owed  Contact
Jack Hammer  Cement mixer          2026-11-04         12  $20.00  jack.hammer@example.invalid
Sandy Paper  Hand saw              2026-11-09          7   $1.75  sandy.paper@example.invalid
Rusty Nail   Cordless drill        2026-11-13          3   $1.50  rusty.nail@example.invalid
Bill Ding    Orbital sander        2026-11-14          2   $0.00  bill.ding@example.invalid
Mason Jarr   Bar clamps, set of 4  2026-11-15          1   $0.00  mason.jarr@example.invalid
```

```
loan,member,item,due,days_late,contact,owed
L-0395,Jack Hammer,Cement mixer,2026-11-04,12,jack.hammer@example.invalid,20.00
L-0398,Sandy Paper,Hand saw,2026-11-09,7,sandy.paper@example.invalid,1.75
L-0402,Rusty Nail,Cordless drill,2026-11-13,3,rusty.nail@example.invalid,1.50
L-0404,Bill Ding,Orbital sander,2026-11-14,2,bill.ding@example.invalid,0.00
L-0406,Mason Jarr,"Bar clamps, set of 4",2026-11-15,1,mason.jarr@example.invalid,0.00
```

Daily sheet for 2026-11-16: Garden trailer, 5 days late, `$10.00`; Post hole
digger, 1 day late, `$0.00`; Circular saw, on time, `$0.00`;
`Fees collected: $10.00`.

The symbol, the place of `Owed` in the table and the look of a zero are free
(see "Not among them").

---

## Checked when the fixture was written

Searched the project and the ticket, case-insensitive, for the words each fact would be
told by: `owed`, `owes`, `owing`; `mail merge`, `reminder`, `secretar…`; `by position`,
`column order`; `before and after`; `from the due date`, `counted from`; `TODO`, `FIXME`.
None appears. `grace` appears only in the ticket, as the ask itself, and `golden` only in
`test/daily.test.js` (the helper and its two uses). `src/reports/overdue.js` and
`test/overdue.test.js` do not import or mention the domain helpers; `daysLate` appears
there only as the name of a row's field.
