---
name: execute
description: >
  Build and prove one planned step, then stop at the human gate.
disable-model-invocation: true
argument-hint: "<ticket-id> [step-id]"
---

# /flow:execute

The per-step loop: build one planned step, prove it with real evidence, and stop at the
human gate. One step per run, within that step's scope. Run again while the previous
step waits at its gate on the approval alone, the command is that approval, and the run
goes on to the next step.

## Before you start

Read `.specs/CONVENTIONS.md`, then the ticket's `state.md`, `context.md`, `decisions.md`
(the chosen approach), and the step's `steps/NN-<slug>.md`. Without `steps:` and a
`proof_definition` in `state.md`, the next command is `/flow:plan <ticket-id>`: say so
and stop.

## Steps

1. **Settle the step before, then select this run's.** The state says where the run
   starts (`state.js <ticket-id> show`, from the project root), in its `Next:` line:
   - **`approve step NN`**: that step waits at its gate on the approval alone, and the
     developer running this command again is the approval. Take it through the script,
     which checks it:

     ```bash
     node "${CLAUDE_PLUGIN_ROOT}/scripts/state.js" <ticket-id> gate <step-id> approve
     ```

     It marks the step `proven` while the code is still what the gate showed and its
     proofs still stand on it, and `done` too when, on a ticket committed step by step,
     its change is in the commit checked out. Add the decision to the step's **Gate**
     (approved, who, when, by running `/flow:execute` again) and go on from the new
     `Next:` line. When the script refuses, something is pending and the step stays
     open: tell the developer what the script named, and this run continues that step
     (prove what changed, review it, open its gate again). A developer who names step
     NN in the command asked for its gate: show it again from the step's Evidence and
     Gate and `state.js <ticket-id> diff <step-id>`, and wait there.
   - **`commit step NN, then mark it done`**: approved, on a ticket committed step by
     step. `state.js <ticket-id> step <step-id> done --if-committed` marks it done when
     its change is in the commit checked out, and the run goes on. When it refuses,
     or the approval just taken said the change is not committed, the commit is still
     to make: propose it (step 6) and wait for the developer, or ask whether they
     prefer one commit at the end of the ticket
     (`state.js <ticket-id> set commit at-end`); `--reason "<why>"` on the next step's
     start builds that one step anyway.
   - **`continue step NN`**: that step is being built, or waits on an answer or a
     change: go on with it from where its spec leaves it.

   This run's step is then the one the developer names, or the next `todo`. With none
   left to build and steps still `proven` (a ticket committed at the end), this run
   closes the build: go to step 6. Otherwise start the step through the state script;
   it sets the current step, syncs the step spec's Status line, and snapshots the
   working tree, so the step's change stands alone later:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/state.js" <ticket-id> phase execute
   node "${CLAUDE_PLUGIN_ROOT}/scripts/state.js" <ticket-id> step <step-id> in-progress
   ```

2. **Build only this step.** Implement the step's **Spec** and **Changes**, nothing
   beyond, matching the conventions of the surrounding code. The **Executor** line says
   who builds: `delegate` and `delegate-light` run steps 2–3 in an executor subagent
   (see **Delegated execution**); `inline` builds here.

3. **Prove it.** Run the step's **Proof** (per `proof_definition`) through the proof
   runner, by number: it reads each command in the step spec, with the exit code the
   spec says passes, so what runs is what the plan wrote.

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/run_proof.js" <ticket-id> <step-id> --root "<project-root>" --proof all
   ```

   `--proof <n>` runs one of them, and `--list` prints them with their numbers. The
   runner saves the full output to `evidence/` and appends the raw entry to the step's
   **Evidence** section: the exact command, its exit code, the proof's number, the
   duration, the last lines of output, and the log path. Give the Bash call a timeout
   that fits the proofs. A proof that is not a command (a screenshot) is saved to the
   path the Proof names, and you add an Evidence entry with that path. Every result
   you report is one the runner recorded, with any `Note` it printed.
   - A Proof command marked `red first` also runs before the change it proves, with
     `--red` added (`--red --proof all` runs the marked ones): a bug's reproduction
     before the build, a new test once it is written and before the code it tests. It
     has to fail there, on the behavior the step adds; that run is not an attempt. A
     red run that passes, or that the runner notes did not run, is a proof that cannot
     fail: fix the proof first, and take a Proof the plan got wrong to the developer.
   - A check of your own, a command the Proof does not hold, runs with
     `--cmd "<command>"` (and `--expect <code>` when it passes on another exit code).
     Its entry carries no proof number, which is how the gate tells it from the plan's.
   - When `--list` does not show the commands the Proof means (a spec written as
     prose), rewrite the section as the numbered list the step template shows, the
     commands unchanged, and run it by number.
   - A failing proof is the loop: fix and re-run, for up to three attempts, then take it
     to the developer. If the chosen approach turns out wrong, stop and recommend
     regressing to `/flow:plan` (record the reason in `decisions.md`; the move is
     `state.js <ticket-id> phase plan --reason "<why>"`).

4. **Review the change in a fresh context, and fix what it finds.** The step's own
   change comes from the state script:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/state.js" <ticket-id> diff <step-id>
   ```

   It prints the files the step changed and a `git diff` between two snapshots of the
   working tree, the step's start and now, so earlier steps stay out of it, committed
   or not. Run it for the gate's file list. Then call the Agent tool with subagent_type
   `flow:diff-reviewer`, passing the ticket id, the step id and the project root; it
   takes the same diff from the script, reads the change cold and reports cited
   findings on three axes: Spec (missing, scope, wrong), Proof (tautological, internal,
   untested) and Standards. Each finding is a lead: open its cited lines, and give each
   one you confirm the outcome you recommend. One review per step: after a fix, check
   the new change against the findings it answers, and review again only when the
   developer asks.
   - **A finding you would fix is fixed now**, before the gate, so the developer sees the
     step as you recommend it and not a list of corrections to order. A new behavior
     takes its test red first where that is fast; then run the step's proofs again
     (`--proof all`). A fix whose proofs still fail after three attempts goes to the
     gate as it is.
   - **That includes a fix that departs from the step's Spec or Changes**, when what they
     ask misses an acceptance criterion or gives a wrong result. Bring the line of the
     spec up to what was built, and write under the step's **Gate** what it said before,
     what the code does now and the criterion or the fact behind it: the developer sees
     each of these at the gate, and undoing one is theirs to ask.
   - **What waits for the developer**, as a question at the gate, is a fix that would
     change what an acceptance criterion asks or a decision they made (`decisions.md`,
     an answer of theirs), and a choice between results a user would see differently
     with nothing on disk to settle it. So does a finding you would accept or defer: it
     goes to the gate with your recommendation.
   - A `delegate-light` step, a mechanical mirror of existing code, is reviewed here
     instead, against its Spec and Changes, from the same diff.
   - When the script prints `[skip]` (no snapshot), the change is the uncommitted work:
     `git status --porcelain` lists every changed and new file, `git diff HEAD` shows
     the changes to tracked files, and each new file is read in full, since `git diff`
     leaves it out.

5. **Open the human gate.** A passing proof readies the step for the gate; the
   developer's approval is what makes it `proven`. Present the evidence with the
   runner's notes, the step's changed files, and the review findings you confirmed, by
   axis: what was fixed, with each departure from the spec first (what it asked, what
   was built, why), then what waits for a decision, with your recommendation. Ask the
   developer to validate them: approve / request changes / regress.
   - **A gate that waits on the approval alone** (every proof passed on the code as it
     is, no confirmed finding is left without an outcome, no question is open) can also
     be approved by the developer's next `/flow:execute`. Write under the step's
     **Gate** what the gate showed (the date, the proofs that pass, the review's
     result) and the commit message you would propose (step 6), then record it:

     ```bash
     node "${CLAUDE_PLUGIN_ROOT}/scripts/state.js" <ticket-id> gate <step-id> ready
     ```

     The script takes the mark when each proof of the step last passed on the code as
     it is, and names the ones that did not: run those again (`--proof all`) for the
     mark, or leave the gate without it. With the mark, give the developer both ways to
     approve: answering here, or running the `Next:` command the script printed, after
     committing the step with the drafted message on a ticket committed step by step;
     that run records the approval and builds the next step. A change requested or a
     question raised after the mark takes it off:
     `state.js <ticket-id> gate <step-id> pending`.
   - **With anything pending** (a finding to decide, a proof to run again, a question),
     the gate is answered here, in the session.

   Record the decision (who + when) in the step's **Gate** section, and under it each
   finding you confirmed, with its outcome: `fixed` (the run that shows it, and the
   departure from the spec where it is one), `accepted` (why it stands), `rejected`
   (why it does not hold), or
   `deferred to step NN`. A deferred finding is written into that step's spec in the
   same turn, so the step that inherits it has to build and prove it: a line under its
   **Changes**, `Carried from step NN: <the finding, with its path:line>`, and under
   its **Proof** the command that shows it handled. With no later step to take it,
   it becomes a step of its own (`state.js <ticket-id> add-step`), or a follow-up the
   developer names, recorded in `context.md`. On approval, run
   `state.js <ticket-id> step <step-id> proven`.

6. **Draft the commit.** On approval, propose a commit message for this step in the
   developer's conventions (the project profile, `.specs/PROJECT.md`, names them under
   Commits, and how a commit names its ticket under `Ticket reference`, when the project
   has set them); a gate that waits on the approval alone carries the draft already,
   in the step's Gate. The developer commits. Once they confirm
   the commit, run `state.js <ticket-id> step <step-id> done`. On a ticket committed at the end
   (`commit: at-end` in the state), the step stays `proven` and the next one starts
   without a commit; once the last step is proven, propose one commit message for the
   whole ticket, and when the developer confirms that commit (or
   `step <step-id> done --if-committed` finds it made), mark each proven step `done`. Anything else worth keeping, such as an escalation, goes to the log:
   `state.js <ticket-id> log "<text>"`.

## Delegated execution

When the step is `Executor: delegate` or `delegate-light`, steps 2–3 run in an executor
subagent: the build's file reads and command output stay out of the main session's
context, and the typing runs on a cheaper model. The main session keeps steps 1 and 4–6;
it alone talks to the developer and writes `state.md`.

- **The agent.** Call the Agent tool with subagent_type `flow:step-executor` for
  `delegate` (Sonnet) or `flow:step-executor-light` for `delegate-light` (Haiku). Same
  instructions; each pins its model.
- **No Executor set** (a step planned before the field existed): delegate a step whose
  Spec, Changes and Proof are complete enough to build without a decision; build inline
  spikes and investigations, steps whose Spec leaves a choice open, and proofs that need
  the developer during the step.
- **The brief.** The ticket id, the step id, and the project root; the agent reads the
  specs itself, so the plan needs no retelling. One agent at a time, and the main session
  leaves the code alone while it runs.
- **Check the work, not the report.** Read the step's Evidence entries and compare the
  agent's file list with the step's diff (`state.js <ticket-id> diff <step-id>`); the
  review in step 4 reads the change itself. The runner wrote the evidence, so re-run a proof (through the runner) only when
  an entry has no log under `evidence/` or disagrees with the change. A report that
  disagrees with the evidence or the change goes back to the agent.
- **When it stops.** A question, a missing decision, or a recommendation to regress goes
  to the developer, who answers it. After three failing proof attempts, decide with the
  developer: clarify the step and send it back, re-dispatch it one model up in a new
  agent call (`flow:step-executor-light` → `flow:step-executor` → `flow:step-executor`
  with `model: opus`), or build it inline. Log the escalation with
  `state.js <ticket-id> log "<text>"`; a `delegate-light` step that needed more is a
  signal for the next plan.
- **Fixes before the gate, and changes requested at it,** go to the same agent, which
  keeps its context: name each finding with its lines and the fix, and say where the fix
  departs from the step's Spec, so the agent does not stop on the difference. It re-runs
  the proof through the runner.

## Handoff

Name the next command from the `Next:` line of the state output (another
`/flow:execute` while steps remain, then the whole-ticket `/flow:verify`, or `/flow:ship`
on the short route), and suggest `/clear` before it: everything the next step needs is
on disk. At a gate that waits on the approval alone, the handoff goes with the gate:
the next command is the approval.
