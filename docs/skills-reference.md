# Skills reference

Every skill is independent. The phases, `/flow:start`, `/flow:review`, `/flow:retro`,
`/flow:upgrade`, and `/flow:help` run only when you type them (`disable-model-invocation`): the assistant cannot start a
phase by itself, and their descriptions cost no context until you call them.
`/flow:status` and `/flow:context` also answer plain requests ("where are we?", "fyi,
the API is rate limited"). Each phase reads `.specs/CONVENTIONS.md`, the ticket's
`state.md`, and its `context.md` before acting, updates `state.md`, and ends by naming
the next command: the `Next:` line `state.js` prints, ticket id included. None of them
run git that writes.

---

## `/flow:start` — entry

- **When:** starting or resuming a ticket.
- **Does:** takes the ticket's id or a link to it (+ optional title); runs `init_spec.js`
  to scaffold `.specs/<ticket-id>/`, the repo-level `CONVENTIONS.md` (refreshed while
  unedited) and, once per project, the profile `PROJECT.md`; records the link;
  orients from `state.md`. On an existing ticket it resumes and points to the current
  phase; on a new one it suggests a ticket branch when you are on the default branch.
  While the profile is still empty, it proposes its first values from what the
  repository shows, for you to confirm in one reply.
- **Writes:** the `.specs/` scaffold; the profile's values you confirm.
- **Hands off to:** `/flow:understand` (new ticket) or the current-phase skill (resume).

## `/flow:understand` — phase 1

- **When:** after start, to understand the ticket.
- **Does:** reads the ticket, comments included, in the system that holds it (settled by
  your link, the profile's `Tracker`, what the repository shows, the only tracker within
  reach when its ticket fits, or by asking you), with
  whatever the session reaches or from your paste; captures its type, problem, scope (for
  a bug, the symptom as reported), and acceptance criteria; invites extra context, and
  who else has a say in the approach; actively determines design involvement (does
  not rely on a design link being in the ticket). What the ticket leaves open goes on as
  a premise, with what the ticket says on the point, the answer the work goes on with
  and what it rests on, or that it is a guess: you can change it then, and you confirm
  it at the plan. It asks for no approval, and stops for an answer only where that
  changes the next phase. It only reads the tracker.
- **Writes:** `understanding.md`, `context.md`; the profile's `Tracker` while it is empty;
  sets `design_involved`, and the title when the ticket started from its id alone.
- **Hands off to:** `/flow:design` (if design), then `/flow:explore`, or `/flow:plan` on
  the short route, which it offers for a small, clear change and you choose. You continue
  in the same session.

## `/flow:design` — phase 2 *(conditional)*

- **When:** `design_involved: true`.
- **Does:** asks for a reference per screen or component in scope (a link to it in your
  design tool, or an exported image); the `flow:design-reader` subagent (Sonnet) reads
  them with whatever the session reaches (context, screenshots, variables), saves exports
  to `assets/`, and records design notes tied to acceptance criteria — the large design
  payloads stay out of the main session.
- **Writes:** `assets/`, the Design section of `understanding.md`; the profile's `Designs`
  while it is empty.
- **Hands off to:** `/flow:explore` (`/flow:plan` on the short route); `/clear` first when
  screenshots were opened.

## `/flow:explore` — phase 3

- **When:** after understanding (and design, if any).
- **Does:** maps the relevant code with `file:line` evidence — fanned out to parallel
  `flow:code-mapper` subagents (Haiku), whose leads the main session confirms before
  relying on them; surfaces at least two viable options with pros/cons and risk/effort;
  measures the claims that decide between them (a probe under `spike/` for a behavior,
  a repository-wide search for an absence), or marks them `unverified`; names where the
  project does in two ways something the change will also do (its tests included), and
  lists each pair, on a line of its own, among the choices the options leave for the
  plan. Diverges — does not decide, and asks for nothing. A **Bug** is explored from a red reproduction first
  (`skills/explore/BUG.md`, loaded only for bugs): a command that fails on the reported
  symptom, shrunk, then ranked falsifiable hypotheses tested with probes it removes, and
  options whose proof is the reproduction turning green.
- **Writes:** `discoveries.md`; probes under `spike/`; for a bug, the reproduction under
  `repro/`.
- **Hands off to:** `/flow:plan`, in the same session.

## `/flow:plan` — phase 4

- **When:** after exploring, to converge.
- **Does:** records your chosen approach as an ADR, and drafts a decision summary for
  whoever else has a say in it, for you to send before the build; agrees the proof strategy from the
  project profile's proof commands and runs each kind of proof command once on the
  untouched tree (the baseline, recorded in `plan.md`; a slow run the profile already
  times is taken from there), keeping what a command the ticket changes prints today
  (a run labelled `before:`); slices the work into vertical, provable steps (tracer
  bullets), each proof sized to its step, with the slow runs left for verify and a
  runtime tail as a step of its own; writes each step's Proof as a numbered list of
  commands, which the runner runs by number, and the criteria table (each acceptance
  criterion with the level of its proof, its step and the proof's number there, or a
  `gap` with the reason); asks you, in one message, the approach, the premises understand
  went on with and the choices explore left for the plan, or lists what it decided
  without asking, each with its basis, and shows that list at approval; marks who
  builds each (`delegate` to a Sonnet subagent, `delegate-light` to a Haiku one, or
  `inline`) and which proofs run `red first` (new behavior, fast enough to run twice).
  For a bug, the fixing step's proof is the reproduction, run red before the fix and
  green after. On the short route it reads the few files the change touches itself and
  proposes the one approach; the ADR is one to three sentences unless there was a real
  trade-off. A port is planned from the code it mirrors (`skills/plan/PORT.md`, loaded
  only for ports): each transformation cites its legacy line, and what has none is
  listed as new behavior. Before it presents the plan, it checks it against the disk
  (`check_plan.js`: cited lines that do not exist, criteria without a row, rows whose
  proof no step holds) and, on the full route, has `flow:plan-reviewer` (Sonnet,
  read-only) read it in a fresh context on Claims, Criteria, Decisions and Steps; it
  checks the findings, corrects what is a fact about the plan, and shows you the rest
  at approval (`Plan review: off` in the profile skips the reading). The approval is asked
  last, on the plan as written, even when you approved an outline of it before.
- **Writes:** `decisions.md`, `plan.md`, `steps/NN-<slug>.md`; `decision-summary.md`
  when someone else has a say; what the baseline
  measured, in `.specs/PROJECT.md`; sets `proof_definition` and `steps:` in `state.md`,
  and `commit: at-end` when you prefer one commit for the ticket.
- **Hands off to:** `/flow:execute`, after `/clear`.

## `/flow:execute` — phase 5

- **When:** to build a planned step.
- **Does:** implements one step's scope — inline, or delegated to an executor
  subagent (`flow:step-executor` on Sonnet, `flow:step-executor-light` on Haiku); runs
  its proof through the bundled `run_proof.js`, by number (`--proof all`: the runner
  reads the commands in the step spec, so what runs is what the plan wrote), which
  records the raw evidence (a proof marked `red first` runs before the change too, and
  has to fail there); has the step's
  own change (`state.js diff`, from the snapshot taken when the step started) reviewed
  in a fresh context by `flow:diff-reviewer` (Sonnet, read-only), whose
  cited findings on Spec, Proof and Standards the main session checks (a mechanical
  `delegate-light` step is reviewed by the main session); fixes what it would recommend
  fixing and runs the proofs again, a fix that departs from the step's spec to meet a
  criterion included and shown as such; opens the human gate and
  records each finding's outcome there (a finding deferred to a later step is written
  into that step's spec); on approval **drafts a commit message** (never commits). A gate
  that waits on the approval alone is recorded as such (`state.js gate <step-id> ready`,
  which checks the proofs against the code), and the next `/flow:execute` then approves
  it (`gate <step-id> approve`: proven while the code is what the gate showed, done when
  committed) before building the next step; anything pending keeps the step open. By default a step starts once
  the previous proven step is committed (`--reason` to start anyway); with
  `commit: at-end` the steps stay `proven` and one commit closes the ticket's build.
- **Writes:** code; the step's Evidence/Gate; logs under `evidence/`; step status in
  `state.md`.
- **Hands off to:** `/flow:execute` (next step), then `/flow:verify`, or `/flow:ship` on
  the short route, with `/flow:review` offered first when the ticket has several steps;
  `/clear` first.

## `/flow:verify` — phase 6

- **When:** to prove a step or the whole ticket.
- **Does:** for the whole ticket, first fetches the base and reads `state.js fresh`:
  behind it with files both sides changed, or a merge that would conflict, it stops
  before any proof and tells you. Then runs the proof without changing code (each
  criterion's proof from the plan's criteria table, as written: a step's proof by its
  number, `--proof <step-id>:<n>`), through the
  plugin's `run_proof.js`,
  which records raw evidence (per step, or per acceptance criterion in
  `verification.md` for a whole-ticket check, where the slow runs the plan left for the
  ticket run once); opens the human gate. **Proves, does not fix** — on failure it
  recommends regressing to `/flow:execute`.
- **Writes:** the step's Evidence/Gate or `verification.md`; logs under `evidence/`;
  status in `state.md`.
- **Hands off to:** `/flow:execute` (a step) or `/flow:ship` (whole ticket approved).

## `/flow:ship` — phase 7

- **When:** all steps done and verified.
- **Does:** assembles a PR/MR draft from the specs, for a reviewer who sees only the PR,
  in the project's format (the profile's `Format`, else a pull-request template in the
  repository), or in the flow's own (the smallest view of the change, each acceptance
  criterion with its proof inline, merge danger); before the draft, fetches the base
  and reads `state.js fresh`, naming code that changed after its proof and a branch
  behind its base; where the plan kept what a command printed before the ticket, runs
  it again through the runner (`--after all`) and shows the two outputs in the draft;
  suggests the ship sequence (branch, push, open PR). **Suggests, never
  executes** — no git, no assumptions about your VCS host or commit conventions.
- **Writes:** `pr.md`; sets `phase: ship` (then `done` once you confirm shipped).
- **Hands off to:** you.

---

## Utilities (anytime)

## `/flow:status` — the compass

- **When:** anytime, to see where a ticket stands; also reached by asking in plain words.
- **Does:** runs `state.js <ticket> show`; reports phase, step progress, proof status,
  recent navigation; names the next command the script computes. **Read-only** —
  changes nothing.

## `/flow:context` — add context

- **When:** anytime you have context the ticket and code don't carry; sharing it in
  plain words reaches it too.
- **Does:** appends to `context.md` (Links, Constraints, Out-of-ticket decisions,
  Gotchas, Related work). Append-only; routes to `decisions.md` if it changes a
  decision. Does not change phase, write code, or run git.

See [the context channel](context-channel.md).

## `/flow:review` — review a change

- **When:** anytime, on any change: your uncommitted work, a branch, a pull request
  (yours or a teammate's), or a flow ticket's whole change before verify, which the
  `Next:` line offers once a ticket of several steps is built. Works in projects that
  don't use the flow.
- **Does:** pins the change to a base and a head (a pull request's branches come from
  whatever tools the session has for your host, or from you, and are fetched and read
  without touching your working tree); finds its intent (the ticket's `.specs/` record,
  a spec you pass, the pull request's description and linked ticket, ticket ids in the
  commits); has `flow:diff-reviewer` review it in a fresh context on Spec, Proof and
  Standards (one reviewer per axis for a large change); checks each finding against its
  cited lines; reports them by axis, never ranked across. For a pull request, each
  finding is also written as a comment ready to paste. Posting, approving and fixing are
  yours.
- **Writes:** nothing, except for a flow ticket: `review.md` and a log line; findings you
  accept become a new step. In git, it only fetches a pull request's branches.

## `/flow:retro` — look back

- **When:** after a ticket ships (its `Next:` line suggests it), or anytime on a ticket's
  record.
- **Does:** reads the record as the primary source (regressions, escalations, proof runs
  that failed before passing, review findings, changes requested at gates, context added
  late) and proposes changes to the **environment**, most severe first: automated
  checks for mechanical mistakes, lines in the project's `CLAUDE.md` for judgement calls,
  lines in the project profile for what the flow had to learn again, and habits for
  planning and proofs. Every proposal cites the record; you pick what to
  apply. What it finds about the flow itself is written last, as feedback ready to
  paste as an issue.
- **Writes:** `retro.md`.

## `/flow:upgrade` — bring `.specs/` up to date

- **When:** after a plugin update, in a project whose `.specs/` an earlier version of
  the flow wrote; a new or cleared session suggests it while work is in progress.
- **Does:** runs `upgrade.js` for a report (`[ok]`, `[apply]`, `[decide]`, `[note]`),
  then, once you agree, `--apply`: unedited earlier `CONVENTIONS.md` and step
  templates are replaced, older `state.md` files are rewritten in the current format,
  and a project without a profile gets the empty `PROJECT.md`.
  With you, it merges local edits on an earlier contract into the current one and maps
  values the flow no longer knows (a step status like `blocked`). Done tickets stay as
  they are. Ends with each ticket's next command.
- **Writes:** `.specs/` only; never git.

See [Upgrading `.specs/`](specs-and-state.md#upgrading-specs-from-an-earlier-version).

## `/flow:help` — explain the flow

- **When:** anytime the developer wants to understand the flow or has questions about it.
- **Does:** explains the phases, skills, principles, navigation, and `.specs/` in plain
  language; tailors to an active ticket via `CONVENTIONS.md`/`state.md` when present.
  Read-only — it teaches and changes nothing. For "where am I", use `/flow:status`.
