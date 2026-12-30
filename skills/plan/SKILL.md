---
name: plan
description: >
  Record the chosen approach as an ADR and slice the work into small, provable steps.
disable-model-invocation: true
argument-hint: "<ticket-id>"
---

# /flow:plan

The convergent phase: turn the explored options into a recorded decision and a set of
small, buildable steps. **You architect, it types**: the approach and the slicing are
the developer's choices; this phase drafts the ADR and the step specs from them, writing
`decisions.md`, `plan.md`, and `steps/`. Building starts in `/flow:execute`.

## Before you start

Read `.specs/CONVENTIONS.md` and `.specs/PROJECT.md`, the project profile, then the
ticket's `state.md`, `context.md`, `understanding.md`, and `discoveries.md`. A project
without a profile gets the empty one from the scaffolder, which leaves the ticket as it
is: `node "${CLAUDE_PLUGIN_ROOT}/scripts/init_spec.js" <ticket-id> --root "<project-root>"`.
On the full route, without a context map and options in `discoveries.md`, the next
command is `/flow:explore <ticket-id>`: say so and stop. On the short route
(`route: short`), the plan maps the change itself.

A ticket that ports behavior the code already has (a migration, a rewrite, a criterion
that asks for parity with what exists) is planned from the code it mirrors: read
[PORT.md](PORT.md) and follow it alongside the steps below.

## Steps

1. **Record the decision.** On the full route, the developer chooses among the options in
   `discoveries.md`; when they have not chosen yet, present the options and ask. On the
   short route, read the files the change touches and propose its one approach, with
   `file:line` evidence, for the developer to confirm. Once chosen, append an ADR entry to
   `decisions.md` (append-only): the context, the decision and why, in one to three
   sentences. Where there was a real trade-off, add the rejected options and the
   consequences; with a single sane approach, the entry ends at those sentences.

   The approach is one choice among several that the plan settles. The others come
   from **For the plan** in `discoveries.md` and from what you meet while writing the
   specs: a name a user will see, where something new goes, which of two existing ways
   a step follows, a nearby fix a step takes in or leaves. Ask them with the approach,
   or decide them and list them in the plan (step 3): either way the developer sees
   each one before approving. A recommendation, asked or decided, names what it rests
   on: a `file:line`, the ticket's words, or nothing on disk, and then it is a guess
   and says so.

   What `/flow:understand` left for here is settled the same way: the acceptance
   criteria marked as drafts, and the premises under **Open questions** in
   `understanding.md`, as the code and the measurements now leave them. So the
   developer is asked once, with everything in one message: as questions, the approach
   and what would change a criterion or what a user sees; the rest as a list that
   stands unless they change a line. When their message already chose the approach,
   write the plan on the premises it does not mention, and show those at approval.
   Write what they answer into `understanding.md` at once: a confirmed criterion loses
   its draft mark, and an open question takes its answer, who gave it and when.

   When someone else has a say in the approach (an `Owner` in `context.md`, or the
   developer says so), draft the decision for them before the build starts:
   `.specs/<ticket-id>/decision-summary.md`, readable in a minute by someone outside
   this conversation: the problem in two sentences, the decision and why, the options
   not taken, and what is asked of them (their agreement, or an answer to an open
   question). The developer sends it their way and decides whether to wait. The reply
   comes back through `/flow:context` and is an input to this plan; going on without
   one is logged: `state.js <ticket-id> log "no reply from <owner> on D<n>: going on with <the default>"`.

2. **Agree the proof strategy.** What counts as proof is project-defined (often tests,
   sometimes a command's output or a screenshot). Start from the profile's **Proof
   commands**, and ask the developer for what they leave open. Record it through the
   state script, from the project root:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/state.js" <ticket-id> set proof_definition "<the proof>"
   ```

   Then take the **baseline**: run each kind of proof command the steps will use once,
   on the untouched tree, through the proof runner (the lint, the typecheck, a test
   filter pointed at an existing test, to see that it narrows the run):

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/run_proof.js" <ticket-id> plan --label "baseline: <what>" --root "<project-root>" --cmd "<command>"
   ```

   The runner appends each run to `plan.md`. A baseline is done when the command ran
   with the flags the steps will use, is green before the ticket, and its duration is
   known; a guard that is already red is fixed, narrowed or left out, the developer's
   call. A slow run the profile already times (the whole suite, a build) is taken from
   there; one it does not time is the developer's to run or to vouch for.

   Where the ticket changes what a command the project already has prints or writes (a
   report, a listing, an export), run that command once more on the untouched tree,
   plain, with `--label "before: <what>"`: this is the only moment that output exists,
   and `/flow:ship` shows it beside what the command prints after. One run per output,
   where it is fast; a screen or a slow run is the developer's to capture.

   Then bring the profile up to what the baseline showed, with Edit: a proof command it
   lacks, a flag or a duration it has wrong, and the developer's line for fast once
   they give it. The next ticket's plan starts from it.

3. **Slice the work into vertical steps.** Each step is a **tracer bullet**: a narrow
   path through every layer it touches, provable on its own through the entry point the
   acceptance criteria use (the command, the endpoint, the screen), roughly one commit.
   A slice by layer (all the data first, then the API, then the UI) proves only an
   interface nothing calls yet. Refactoring that makes the change easy comes first, as
   its own step. A wide mechanical change (a rename across the codebase) goes
   expand–contract: add the new form, move the callers in batches, then remove the old
   one. A step too big to prove in one go becomes two. A step that rests on a
   question still open with someone else goes last, and its Spec names the question:
   the steps whose shape the answer cannot change come first.

   Size each step's Proof to the step: the tests of what it changes (a filter the
   baseline showed narrowing the run), and the guards that are fast. A slow run (the
   whole suite of a large project, a build, an end-to-end run) runs once for the
   ticket, at `/flow:verify`; on the short route, in the last step. Where fast ends is
   the developer's line, in the profile (`Fast ends at`); until they draw it, a proof
   that runs in seconds is fast and one that takes minutes is slow.

   Where only a runtime tail shows a criterion (a build, then a probe, an end-to-end
   run or a comparison with its controls), that tail is a step of its own, after the
   code steps it exercises and built `inline`: its runs are long, it has little to
   type, and an executor would spend its turn budget waiting on them.

   For each step, copy `steps/_TEMPLATE.md` to `steps/NN-<slug>.md` (NN = 01, 02, …),
   replace the `<n>`/`<title>` placeholders, and fill **Spec**, **Changes**, and
   **Proof**: a numbered list, each item starting with its exact command in backticks,
   as the template shows. The runner runs a proof by its number and reads the command
   there, so a command is written once, in its step, and nobody types it again. Each
   one exits non-zero exactly when the step fails its criterion; one that passes on
   another exit code says `expect <code>` after the command. Check each spec once it
   is written: `run_proof.js <ticket-id> <step-id> --root "<project-root>" --list`
   prints its proofs as the runner reads them. **Evidence** and **Gate** belong to
   `/flow:execute`.

   Mark a Proof command `red first`, after the command, when it proves new behavior and
   is fast: it runs once before the change, where it has to fail, and again after.
   Guards (lint, typecheck, the existing suite) and mechanical steps carry no mark. A
   slow proof of new behavior runs once, after the change; when the developer wants to
   see it fail, a last step breaks the change, shows that proof red, and restores it.
   For a bug, the fixing step's Proof is the reproduction from `discoveries.md`, made a
   regression test where a seam reaches the bug, marked `red first`.

   Then fill `plan.md` with Edit, so the baseline entries the runner recorded stay as
   they are: the approach in a paragraph, the ordered steps with the acceptance
   criteria each one proves, the proof strategy with the slow runs left for verify,
   and **Criteria and proof**, one row per acceptance criterion: the level of its
   proof (`runtime`: the running product; `test`; `construction`: read off the code;
   `manual`: the developer checks), the step that proves it, and the proof: its
   number in that step (`proof 2`), where the command lives, or the command itself for
   a run no step holds (a slow one left for verify). `/flow:verify` runs that table as
   written. Before a row plans a runtime proof, read
   from the code that the environment or path the criterion names reaches the change
   (a flag, a hidden entry, a platform with no target). A criterion this ticket will
   not show, or not at the level it asks for, is a `gap` row with the reason.

   Under **Decided without asking**, list each choice the specs make that the
   developer did not: one line with the choice, the step it is written in, and what
   it rests on. A Spec line that tells the builder to leave something alone is such a
   choice. Every line of **For the plan** in `discoveries.md`, every draft criterion
   and every premise in `understanding.md` ends up answered by the developer or listed
   here.

4. **Choose who builds each step.** Set each step's **Executor** line to one of:
   - `delegate`: a subagent on Sonnet builds it, so the spec must be buildable without a
     decision: the files to touch, the existing code to follow (`file:line`), and the
     exact proof commands.
   - `delegate-light`: a lighter subagent on Haiku, for mechanical steps with nothing to
     interpret: a rename or move, a config or copy change, a field or test case that
     mirrors an existing one line for line, with a fast, deterministic proof. New logic,
     changes across modules, and anything touching security, data, or concurrency go to
     `delegate`.
   - `inline`: the main session builds it: spikes and investigations, steps that leave a
     choice open, and proofs that need the developer during the step.

   Aim for `delegate` or `delegate-light` by writing complete specs; when unsure between
   the two, choose `delegate`. The developer can change any step when approving the plan.

5. **Mirror into state** through the state script: set the phase, then add one entry per
   step, ids matching the NN files. `/flow:execute` sets the current step when work
   starts. On a re-plan, `remove-step <id> --reason "<why>"` drops a step still `todo`.
   The ticket starts with the profile's commit policy. When the developer prefers one
   commit for the whole ticket over one per step, record it with `set commit at-end`,
   and in the profile's `Policy` too when they say it is how they work in this project.

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/state.js" <ticket-id> phase plan
   node "${CLAUDE_PLUGIN_ROOT}/scripts/state.js" <ticket-id> add-step 01 "<step title>"
   ```

6. **Check the plan against the disk**, once the specs and the state are written:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/check_plan.js" <ticket-id> --root "<project-root>"
   ```

   It reports what needs no judgement: a cited file or line that does not exist, a step
   without a spec, a criterion without a row, a row whose proof its step does not hold,
   a plan with no baseline run. Each finding is a fact about the disk: correct the plan
   or the record and run it again, until it finds nothing or what is left is the
   developer's to settle at approval.

7. **Have the plan read cold**, on the full route. On the short route the plan goes to
   the developer as it is; the profile's `Plan review` changes either default (`on`:
   every plan; `off`: none), and so does the developer's word in this session. Every
   later review compares the work with this plan, and its author reads it with the
   conversation in mind. So call the Agent tool with subagent_type `flow:plan-reviewer`,
   passing the ticket id and the project root: a fresh context reads the plan against
   the code, the acceptance criteria and what the developer decided (about two minutes,
   once per ticket). Its findings are leads: read the line each one cites, then settle
   each:
   - **a fact about the plan** (a cited line that says something else, a proof that
     cannot fail, a clause of a criterion nothing proves, two specs that disagree):
     correct the spec, the proof or the table, and run `check_plan.js` again;
   - **the developer's to decide** (a choice made without a word, a spec against what
     they said, a step to split, a new way for the product to fail): it goes to them
     at approval, as a question or as a line under **Decided without asking**. An
     answer they gave in this conversation that the record does not hold is written
     into `decisions.md` now;
   - **wrong about the plan or the code**: dropped, with the line that shows why.

   Record each finding and what became of it under **Review** in `plan.md` (add the
   heading, before **Evidence**, where the plan has none), one line each: `corrected`
   (what the plan says now), `for the developer` or `dropped: <why>`. The plan is read
   once: corrected, it goes to the developer, who can ask for another reading.

## Handoff

The developer approves the plan here, once: the specs as they stand after the check and
the cold reading. A yes given earlier in the session, to the approach or to a draft or
an outline of the plan, settled what it showed. The specs, what the reading corrected
and each choice made since are new to them: say which those are, and ask for the
approval on the plan as it is now.

Present the plan for that approval: the decision, the proof strategy with
its baseline durations and the slow runs left for verify, and the ordered steps with
who builds each, the criteria each proves, and the proofs marked `red first`, any of
which the developer can change. When a decision summary was drafted, say who it is
for and that the build can wait for their answer. Show the criteria table and name
each `gap`: a gap
stands once the developer accepts it here. Show what stands under **Decided without
asking**, each line with its basis: any of them is the developer's to change, and a
guess is theirs to confirm. When the plan was read cold, say what the review found,
one line per finding: a finding that is theirs to decide as a question, a corrected
one with what was wrong and what the plan says now, and the dropped ones as a count.
Say how the steps are committed (one by
one, unless the developer chose one commit at the end), and what you added to the
profile. Ask whether the granularity is right: a step to split or merge, a step that
cannot be proven on its own.
Once approved, name the next command from the `Next:` line of the state output, and
suggest `/clear` before it: the plan is on disk. When the
developer wants to revisit exploration or understanding instead, that is a regression:
record the reason in `decisions.md` and move back with
`state.js <ticket-id> phase <earlier phase> --reason "<why>"`.
