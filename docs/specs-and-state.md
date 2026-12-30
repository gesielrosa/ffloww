# Specs & state

`.specs/` is the flow's memory: the durable, auditable record of the work, living in
the *consuming* project. State lives here on disk — never only in the agent's context —
so the work survives context compaction and any skill can resume from it.

## Layout

```
.specs/
  CONVENTIONS.md            # shared contract, kept current until edited
  PROJECT.md                # the project profile: tracker, proof commands, commit policy, PR format
  <ticket-id>/
    state.md                # single source of truth (see below)
    understanding.md        # problem, scope, acceptance criteria (+ design notes)
    context.md              # extra context the developer provides
    discoveries.md          # exploration findings, options, and the choices left for the plan
    decisions.md            # ADR log: chosen approach, trade-offs, regression reasons
    plan.md                 # the step breakdown, what was decided without asking, the criteria table, the baseline runs
    decision-summary.md     # the decision, for someone else with a say (created by /flow:plan)
    steps/
      _TEMPLATE.md          # template /flow:plan copies per step
      NN-<slug>.md          # one spec per step: executor, spec, changes, proof, evidence, gate
    verification.md         # whole-ticket check, one entry per acceptance criterion
    evidence/               # full proof logs, written by the proof runner
    assets/                 # design exports, screenshots, reference images
    spike/                  # probes that measured a deciding claim (created by /flow:explore)
    pr.md                   # PR/MR draft (created by /flow:ship)
```

`/flow:start` scaffolds all of this by running `init_spec.js`. The scaffolder is
idempotent — re-running on an existing ticket overwrites nothing.

A ticket's folder is named by its id, as the tracker writes it (`AB-1234`, `AB#1234`,
`PAY-42`, `42`). The scripts take every form of a ticket to the same folder: a `#42` or an
`acme/labels#42` loses its sign, and a link gives the id in it
(`scripts/lib/ticket.js`), so `/flow:start https://github.com/acme/labels/issues/42`
starts `.specs/42/`, with the link recorded in `understanding.md`. A link that holds no
id (a card with a hash) is passed beside one: `init_spec.js CARD-7 --link "<url>"`.

## `CONVENTIONS.md` — the shared contract

Written into the project by `/flow:start` and read by every phase at start. It is how
independent skills stay consistent without referencing each other's files, and the one
home of the rules they share: the commands and how a phase ends, the state rules, the
roles, how systems outside the repository are settled and read, the gate protocol, the
git/PR policy, and the principles.

Its first line is a stamp with the hash of its body. While the body still matches the
stamp, `/flow:start` refreshes the file to the installed version of the flow; so it
does for an unedited contract written before the stamp existed. It is safe to edit to
fit local conventions: an edited file is kept as is. When the edits sit on an earlier
contract, `/flow:start` warns and `/flow:upgrade` merges them into the current one
(`init_spec.js --print-conventions` prints it).

## `PROJECT.md` — the project profile

What the flow has learned about the project that every ticket needs and none should
learn twice. `/flow:start` writes it once, empty, and from then on it is yours. While
it is still empty, the scaffolder lists what the repository shows (the remote's host, the
ticket ids recent commits cite, the remote's default branch, a pull-request template, the
manifests and their test, lint and build scripts, the CI files, recent commit subjects),
and `/flow:start` proposes the profile's first
values from that in one message, for you to confirm or correct in one reply; it writes
only what you confirm. Say you would rather fill it as tickets go and the offer ends.
`init_spec.js --profile-hints` prints that list anytime. The profile holds:

- **Tickets and designs**: `Tracker`, the system and project the tickets live in, which
  `/flow:understand` writes after the first ticket it reads; `Ticket reference`, how a
  commit or a PR names its ticket so the tracker links it (`AB#1234`, `Fixes #42`,
  `PAY-42`); and `Designs`, the design tool, which `/flow:design` writes the same way. They
  name the system, not the tool that reads it, which is each machine's.
- **Proof commands**: each command the flow uses as proof here, with the flags that
  make its output valid evidence and how long it takes, and `Fast ends at`, the longest
  a proof may take and still run in every step. `/flow:plan` starts its proof strategy
  from these, takes a slow run the profile already times from there, and adds what its
  baseline measured.
- **Plans**: `Plan review`, whether a fresh agent reads a ticket's plan before you
  approve it: empty, it does on the full route and not on the short one; `on` and
  `off` make it every plan or none.
- **Commits**: `Policy` (`per-step` or `at-end`), which a new ticket starts with, and
  the message convention commit drafts follow.
- **Pull requests**: the `Base branch` tickets merge into, and the `Format` a PR draft
  fills: a template's path, or the shape you describe. `/flow:ship` uses it, then a
  pull-request template it finds in the repository, then its own draft.
- **Notes**: anything else every ticket should know.

The lines written as `- Name: value` are settings the scripts read (`Policy`,
`Base branch`); the rest is prose for the phases. `/flow:retro` proposes changes to it.

## `state.md` — the single source of truth

Parseable front matter plus a human-readable navigation log:

```markdown
---
ticket: "AB-1234"
title: "Add CSV export to reports"
created: "2026-06-19"
phase: execute
design_involved: true
route: full
commit: per-step
proof_definition: "pnpm test + screenshot of the modal"
current_step: "02"
steps:
  - { id: "01", title: "Add the CSV exporter", status: done, base: "8a83e71…", head: "26fdaf5…" }
  - { id: "02", title: "Wire the export button", status: in-progress, base: "26fdaf5…" }
---

# AB-1234 — Add CSV export to reports

## Where we are

Phase: **execute**. Steps: 1 of 2 done; current: 02 — Wire the export button (in-progress).
Next: run `/flow:execute AB-1234` to continue step 02 — Wire the export button (in progress).

## Navigation log

- 2026-06-19 — flow initialized (phase: start)
- 2026-06-19 — start → understand
- 2026-06-20 — explore → plan
- 2026-06-21 — step 02: todo → in-progress
- 2026-06-22 — (regression) execute → plan: step 02 proof failed, approach changed
```

### The state script

`state.md` changes only through the plugin's `scripts/state.js` — the guard hook blocks
hand edits. Skills call it; you can too:

```bash
node state.js AB-1234 show                 # where we are, and the next move
node state.js AB-1234 phase plan           # forward moves are free
node state.js AB-1234 phase explore --reason "missed a caller"   # back = regression
node state.js AB-1234 add-step 03 "Add the download link"
node state.js AB-1234 step 03 in-progress  # one status at a time, one step in progress
node state.js AB-1234 diff 03              # what step 03 changed, and the git diff for it
node state.js AB-1234 fresh                # how far behind the base, and which proofs predate the code
node state.js AB-1234 set commit at-end    # one commit for the ticket, after the last gate
node state.js AB-1234 gate 03 ready        # step 03's gate waits on the approval alone (checked, and stamped with the code)
node state.js AB-1234 gate 03 approve      # the developer ran /flow:execute again: proven, and done if committed
node state.js AB-1234 step 03 done --if-committed   # done once its change is in the commit checked out
node state.js AB-1234 normalize 02=todo     # an older state.md, in the current format (/flow:upgrade)
```

It keeps the front matter valid YAML, checks every phase and step move, syncs each step
spec's Status line, appends the navigation log, and rewrites "Where we are".

When a step starts, the script also snapshots the working tree as a git tree id (`base`),
and again when the step is proven (`head`). A snapshot is built in a temporary index, so
your index, branch and files stay as they are, and it leaves `.specs/` and ignored files
out. `diff <step-id>` prints the files between the two and the `git diff <tree> <tree>`
command, new files included: the step's change alone, whether or not the steps before it
were committed. Outside git, or for a step started before the flow took snapshots, it
says so and the change is the uncommitted work.

`gate <step-id> ready` records that a step in progress waits at its gate on your
approval alone, with a snapshot of the code the gate showed (`gate`, beside `base`). The
session says so when the review left nothing to decide and no question is open; the
script checks the part that is on disk, and takes the mark only when the last run of
each proof in the step's spec passed on that code. From then on the `Next:` line reads
`approve step NN`, and your next `/flow:execute` runs `gate <step-id> approve`: the step
becomes `proven` while the working tree is still that snapshot and the proofs still
stand on it, and `done` when, on a ticket committed step by step, the files of its
change are in the commit checked out as the gate showed them. If the code changed, the
script refuses and names the files, the `Next:` line reads `continue step NN`, and the
step stays open. `gate <step-id> pending` takes the mark off (a change requested, a
question raised), and any change of the step's status drops it.
`step <id> done --if-committed` is the same check of the commit for a step you approved
in the session; without the flag, `done` takes your word.

`fresh` reads git and the evidence, and changes nothing. It reports the base (the
profile's `Base branch`, else the remote's default) as of the last fetch: how many
commits behind it the branch is, the files both sides changed, and whether the two
would merge, from a dry run on the working tree as it is, committed or not. Then the
proofs: which whole-ticket runs in `verification.md` were recorded on the working tree
as it is now, which on an earlier one, and the files that changed since.

```
Base: origin/main (from .specs/PROJECT.md), as of the last fetch, 12 min ago (2026-06-22T14:03:10Z)
Behind: 48 commits (3 ahead; merge base 1a2b3c4d5e)
Overlap: 2 files changed on both sides
  src/flags.ts
  src/worker/dispatch.ts
Merge: 1 file would conflict in a dry run
  src/flags.ts
Proven: 1 of 5 whole-ticket proofs last ran on an earlier tree than the one here now
  AC 2: the export keeps its filters (2026-06-21T18:42:10Z)
Changed since: 1 file since the run at 2026-06-21T18:42:10Z
  M	src/export/filters.ts
```

Field meanings:

- **`phase`** — the current phase. Skills set it as they run, through `state.js`.
- **`design_involved`** — set by `/flow:understand`. Gates whether `/flow:design` runs.
- **`route`** — `full` (the default) or `short`. `/flow:understand` offers the short
  route for a small, clear change and you choose it: the plan maps the change itself
  instead of a separate explore, and the last step's gate leads to ship, without a
  whole-ticket verify. `/flow:ship` still checks every criterion has evidence.
- **`commit`** — `per-step` (the default) or `at-end`; a new ticket takes the profile's
  `Policy`. Per step, each proven step is committed, and so `done`, before the next one
  starts (`--reason` starts it anyway).
  At the end, which you choose with `set commit at-end`, steps stay `proven` while the
  next ones are built; after the last gate `/flow:execute` drafts one commit message
  for the ticket, and that commit makes them all `done`.
- **`proof_definition`** — what counts as proof for this work; set in `/flow:plan`.
- **`current_step`** — the step being worked, or `null`.
- **`steps`** — one entry per planned step, with a status that advances
  `todo → in-progress → proven → done`, the step's snapshots (`base`, `head`), and,
  while it waits at its gate on the approval alone, the code that gate showed (`gate`).

## Step specs

Each step has its own file with an **Executor** line and five parts: **Spec** (what it
delivers), **Changes** (what to touch), **Proof** (how to prove it), **Evidence** (raw
output from running the proof), and **Gate** (the human decision). `/flow:plan` fills
Executor/Spec/Changes/Proof; `/flow:execute` and `/flow:verify` fill Evidence and Gate.

The Gate holds the decision (who, when) and each review finding that reached it, with
its outcome: `fixed`, `accepted`, `rejected`, or `deferred to step NN`. A deferred
finding is written into that step's spec when the gate closes: a
`Carried from step NN: …` line under Changes and a command under Proof, so the step
that inherits it has to build and prove it, and its reviewer checks it.

**Executor** says who builds the step: `delegate` hands it to the `flow:step-executor`
subagent on Sonnet, which keeps the build's file reads and command output out of the
main session; `delegate-light` hands it to `flow:step-executor-light` on Haiku, for
mechanical steps (a rename, a config change, a case that mirrors an existing one);
`inline` keeps it in the main session (spikes, steps that leave a choice open, proofs
that need you during the step). You can change it when you approve the plan. A
delegated step that fails its proof three times moves one model up: Haiku → Sonnet →
Opus → inline.

**Evidence** is recorded by the plugin's proof runner (`scripts/run_proof.js`), not
retyped: it runs each proof command, saves the full output to `evidence/`, and appends
the command, exit code, duration, last lines, and log path to the step — or, for a
whole-ticket check, to `verification.md`, one entry per acceptance criterion. The
record comes from the script, so the agent cannot paraphrase or invent it. Since a
recorded entry cannot be edited afterwards, the runner masks secrets before it writes
anything (`scripts/lib/redact.js`): the values of environment variables named like
secrets (`*_TOKEN`, `*_PASSWORD`, `*_PAT`, …), auth headers, `key=value` credentials,
credentials in URLs, private keys, and well-known token formats. The entry notes how
many were masked. Proofs should read credentials from environment variables.

A step's proof runs **by its number**. The step's **Proof** section is a numbered list,
each item starting with its exact command in backticks, and
`run_proof.js <ticket-id> <step-id> --proof <n>` (or `--proof all`) reads the command
there: it is written once, by the plan, and never typed again inside a quoted argument,
where a `$`, a backslash or a quote is easily lost without the command failing.
`--list` prints the proofs as the runner reads them, and
`run_proof.js <ticket-id> ticket --proof <step-id>:<n>` runs one as a whole-ticket
entry. The entry carries a `Proof:` line with the number and the step. A command given
with `--cmd` (a baseline, a whole-ticket run no step holds, a check made for the
occasion) is recorded without that line, which is how a reader tells the plan's proofs
from the rest. A flow subagent cannot change the commands of a step's Proof (the guard
denies it); the main session can, with you.

The runner runs each command from the project root, in **bash** where the machine has
one (Git Bash on Windows, found through `CLAUDE_CODE_GIT_BASH_PATH`, the usual install
folders, then `PATH`), and in the platform's shell (`/bin/sh`, `cmd.exe`) otherwise. A
proof is written in the shell the session works in, so it runs as written: process
substitution, `[[ ]]`, the Unix tools Git Bash brings. The shell reads no profile, so
an alias or a function of your terminal is not a command there (the runner notes a
command the shell did not find). On Windows the output comes back through pipes,
because Git Bash cannot write to the log handle directly. The log's header names the
shell that ran. `FFLOWW_PROOF_SHELL` overrides the choice: `default` for the platform's
shell, as before, or the path of a POSIX shell.

In a git work tree each entry also carries the **tree** the proof ran on: a snapshot of
the working tree as the run left it, `.specs/` and ignored files aside. That is what
lets `state.js fresh` tell a proof of the code as it is from a proof of an earlier
state of it, whether or not anything was committed in between. Taking it costs a
fraction of a second per run. Proofs may run side by side: the logs they write do not
get in the way of each other's snapshot. When git refuses one, the entry says so with
git's own words (`Tree: not recorded (…)`), and a gate does not take that run.

A proof's exit code is its verdict: each proof command exits non-zero exactly when its
criterion fails. The runner records what the proof was expected to do beside what it
did, and notes what an exit code can hide:

- `expect <code>`, after the command in the step's Proof, names the exit code that
  passes when it is not 0 (`--expect <code>` for a command given with `--cmd`). A
  search that must find nothing is written
  `` `grep -rn legacyExport src/` — expect 1 ``: `grep` exits 1 on a clean miss, and 2
  or 127 when it could not look, which `! grep …` would turn into a pass.
- `--red` marks a run made **before** the change the proof is for, where it has to
  fail (`--red --proof all` runs the proofs the step marks). The plan marks a Proof command `red first` when it proves new behavior and is
  fast enough to run twice (you say what fast is); guards that are green before and
  after (lint, typecheck, the existing suite) and slow proofs run once. A red run that
  passes gets a note: the proof passes without the change, so it cannot fail on it.
- A **note** is added for a command chained with `;`, `||` or a pipe (the exit code is
  its last part's: `cmd; echo $?` always exits 0), a command negated with `!`, a
  command the shell did not find (exit code 127, or `command not found` in the output),
  and an exit code that is not the expected one. Notes go to the gate with the result.

Before the steps are written, `/flow:plan` runs each kind of proof command once on the
untouched tree (`run_proof.js <ticket-id> plan --label "baseline: …"`), recorded in
`plan.md`: the command works with its flags, is green before the ticket, and its
duration is known, which is what decides `red first`.

The baseline is also the only moment the output a ticket changes still exists. Where
the ticket changes what a command already prints, the plan runs it once more, plain,
with `--label "before: <what>"`; at ship,
`run_proof.js <ticket-id> ticket --after all` runs each of those commands again, as
recorded, into `verification.md` as `after: <what>`, and the PR draft shows the two
outputs one above the other. It is one fast run per output; a screen or a slow run
stays yours to capture.

The duration also sizes the proofs. A step's proof is the tests of what it changes and
the guards that are fast; a slow run (the whole suite of a large project, a build, an
end-to-end run) runs once for the ticket, at `/flow:verify`, or in the last step on the
short route. A runtime tail (a build, then a probe or an end-to-end run with its
controls) is a step of its own, built inline, after the code steps it exercises.

`plan.md` holds **Decided without asking**: one line per choice the specs make that you
did not (a name a user will see, where something new goes, which of two existing ways a
step follows, something a spec tells its builder to leave alone), with the step it is
written in and what it rests on. Every choice `discoveries.md` lists under **For the
plan** ends up answered by you or on that list, and you see the list when you approve
the plan.

`plan.md` also holds **Criteria and proof**, one row per acceptance criterion:

| # | Criterion | Level | Step | Proof |
|---|-----------|-------|------|-------|
| 1 | `--format csv` prints the CSV with its header | runtime | 02 | proof 2 |
| 2 | values with commas are quoted | test | 01 | proof 1 |
| 3 | the import of a large file still ends | test | — | `npm run test:slow` (about 9 min; at verify) |
| 4 | works on the iOS shell | gap | — | no target to run it on; accepted at plan approval |

The level says how the criterion is shown: `runtime` (the running product), `test`,
`construction` (read off the code), `manual` (you check it), or `gap` (not shown in
this ticket, with the reason, yours to accept). Before a row plans a runtime proof, the
plan reads from the code that the environment the criterion names can reach the change.
The Proof column names a step's proof by its number, since the command lives in the
step; a run no step holds (a slow one left for verify) is written out in the row.
`/flow:verify` runs the table as written
(`run_proof.js <ticket-id> ticket --proof 02:2`), so a criterion is proven by the
command its step already ran, read from the same place, not by one typed again at the
gate.

Before the plan reaches you, two readers go over it. `check_plan.js <ticket-id>` reads
what the disk can confirm or deny, and changes nothing: every step in `state.md` has a
spec and every spec a step, with its executor, what it delivers and a proof the runner
reads; every `path:line` the plan, the decisions and the specs cite names a file that
exists and a line it has; every acceptance criterion has a row, and every row a level,
a step that exists and a proof that step holds by that number; the baseline ran. Then,
on the full route, `flow:plan-reviewer` reads the plan in a fresh context for what a
script cannot: whether a cited line says what the plan says, whether a proof can fail,
what the specs decide without a word. `plan.md` keeps the result under **Review**: one
line per finding and what became of it (`corrected`, `for the developer` with your
answer, or `dropped` with why). The reviewer reports and the main session checks;
the approval is yours.

## Gates — "make it prove it"

A step is not done because the agent says so:

- Proof is **raw evidence** — the actual command, its exit code, real output, or a
  screenshot path. Numbers, not opinions.
- The agent **never marks its own work as passing.** It presents evidence; you
  validate it.
- Advancing past a step is **your** decision, recorded in the step's Gate section. You
  give it in the session, or, when the gate waits on nothing else, by running the next
  `/flow:execute`: a command only you can type, checked against the code the gate
  showed.
- These rules are **enforced in code**, not only asked for. The plugin's `PreToolUse`
  hook (`scripts/guard.js`) blocks, in any session, edits to the proof logs under
  `evidence/`, any edit that would remove or change an evidence entry the runner
  recorded (in a step spec, `verification.md` or `plan.md`), hand edits to `state.md`,
  and hand changes to a step's Status line. In the
  flow's subagents it also blocks git commands that write, `state.js` commands that
  change the state (`show`, `diff` and `fresh` only read it), and changes to a step's
  Executor line or Gate section.

## Navigation — human-driven and bidirectional

- You drive every transition. Each phase runs only when you type its command and ends
  by naming the next one; the agent proves, and cannot start a phase by itself.
- By default a step starts once the previous proven step is committed (`state.js`
  refuses otherwise; `--reason` starts it anyway); with `commit: at-end` the steps are
  committed together after the last gate. Either way each step's change is reviewed
  alone, from the snapshot taken when it started.
- You can **advance**, **repeat** the current phase, or **regress** to an earlier one.
- A regression is appended to the navigation log *and* to `decisions.md` with its
  reason. History is never rewritten.
- Run `/flow:status` anytime to see where you are and what to run next.

## Upgrading `.specs/` from an earlier version

A record an earlier version of the flow wrote keeps working, and `/flow:upgrade` brings
it up to the installed version. Its script (`scripts/upgrade.js`) first reports, item
by item, and changes nothing; `--apply` then makes the mechanical part:

- an unedited earlier `CONVENTIONS.md` or `steps/_TEMPLATE.md` is replaced by the
  current one, recognized from `scripts/history/` (every contract and step template
  the flow has written);
- a project without a profile, or with an earlier version's empty one, gets the current
  empty `PROJECT.md`; one that holds anything is yours, and stays;
- a `state.md` in an older shape is rewritten in the current format by
  `state.js normalize`: canonical front matter (a missing `route` becomes `full`), the
  step specs' Status lines in sync, "Where we are" regenerated, one log entry.

What only you can settle comes back as a decision: local edits on an earlier contract
(the report names the contract they started from, so the diff shows exactly your
edits), a value the flow does not know, like a step status `blocked`
(`state.js AB-1234 normalize 02=in-progress`), or a `state.md` the script cannot read.
Steps without an Executor line and evidence written by hand are notes: the flow works
with them as they are. Tickets in phase `done` stay as they are. While work in progress
meets an earlier record, a new or cleared session suggests `/flow:upgrade`.

## Versioning `.specs/`

Whether to commit `.specs/` is the consuming project's choice — ffloww does not impose
a policy. Committed, it doubles as a reviewable ADR/decision trail and feeds the PR
draft; ignored, it stays a local working record.
