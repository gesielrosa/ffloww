# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

> All authored content — skill names, file/dir names, manifests, scripts, and the
> text *inside* skills and templates — is written in **English**. Conversation with
> the maintainer may be in Portuguese, but the package ships in English.

## What this repository is

`ffloww` is a **Claude Code plugin**, named `flow`, and the marketplace that publishes
it (also `ffloww`). It does not ship application code — it ships *agent context*: a set
of **`/flow:*` skills**, six subagents, and the flow's scripts and hooks that, once
installed, replicate a ticket-to-PR development flow in the consuming project, with
whatever tracker, design tool and code host the team already uses.

The flow it encodes (and the human/AI contract behind it):

1. **understand** the ticket — problem, scope, acceptance criteria, read where it lives
2. **design** *(conditional)* — read the design against the ticket (exact screens → assets)
3. **explore** the codebase — diverge, surface options
4. **plan** — decisions/trade-offs (ADR) broken into small, trackable step specs
5. **execute** — build one step at a time, verify each with real proof, human gate
6. **verify** — proof is project-defined (usually tests); raw evidence, never self-graded
7. **ship** — assemble a PR/MR draft from the specs

Governing principles: give it context · explore before build (options) · *you*
architect, *it* types · work in small steps · don't trust it, make it prove it
(numbers, not opinions) · own it. The constant: **the AI diverges and types; the
human converges and decides.**

## Key architecture decisions

- **State is externalized to the target project**, never held in the model's head.
  Each ticket gets a `.specs/<ticket-id>/` folder (in the *consuming* project) that
  is the single source of truth and survives context compaction:
  `state.md` (current phase, step statuses, gate state, navigation log),
  `understanding.md`, `context.md`, `discoveries.md`, `decisions.md` (ADR), `plan.md`,
  `steps/NN-*.md`, `verification.md`, `evidence/` (proof logs), and `assets/`.
- **`.specs/CONVENTIONS.md`** is the shared contract the scaffolding script writes into
  the target project: commands and how a phase ends, state rules, roles, gate protocol,
  git/PR policy, principles. It is the one home of the rules every phase shares, so a
  skill states only what is particular to its phase. Every phase reads it + the
  ticket's `state.md` at start. Its first line stamps the hash of its body: while the
  body still matches, or matches an unstamped contract an earlier version wrote,
  `init_spec.js` refreshes it to the plugin's current template; an edited file is kept,
  and edits on an earlier contract get a warning naming `/flow:upgrade`
  (`--print-conventions` prints the template).
- **Skills are independent; phases run only when the developer types them.**
  `/flow:start`, the phases (`/flow:understand`, `/flow:design`, `/flow:explore`,
  `/flow:plan`, `/flow:execute`, `/flow:verify`, `/flow:ship`), `/flow:review`,
  `/flow:retro`, `/flow:upgrade` and `/flow:help` set
  `disable-model-invocation: true`: their descriptions cost no context in any session,
  and neither the model nor a subagent can start a phase (the Skill tool refuses), so
  "the developer drives transitions" is enforced by the harness. Their descriptions are
  one-line, human-facing. `/flow:status` and `/flow:context` stay model-invoked, so
  plain requests reach them; their descriptions carry one trigger per branch.
  `tests/skills.test.js` pins this split. Each phase ends by naming the next command
  from the `Next:` line `state.js` prints (ticket id included), so the mapping lives
  only in `nextMove()`. Skills never read `docs/` — help and explainer skills must be
  self-contained. `claude plugin details` still counts user-invoked descriptions as
  always-on; measure with a headless `claude -p` listing instead.
- **Instructions are written positively, once.** A rule shared by every phase lives in
  `CONVENTIONS.md`; a rule a hook or script enforces is stated as the lane it protects,
  not as a prohibition; skills dispatch agents by naming the tool (`Call the Agent tool
  with subagent_type flow:<name>`).
- **The flow names roles, never products.** The skills once told every team to read its
  ticket from Azure DevOps and its design from Figma, and named a tool the server had
  renamed months before. So a skill says what it needs (the ticket, the design, the pull
  request) and what to bring back, and the contract's **Outside the repository** says how
  the system is settled: the developer's link, the profile's `Tracker` or `Designs`, what
  the repository shows, the only system within reach when its ticket is about this
  repository, then one question. A connected tool is not evidence: in a lab with
  a work tracker connected and the ticket on the repository's own host under the same
  number, "use whatever this session has" went to the wrong tracker first every time, and
  Sonnet recorded its ticket. The first ticket read writes the system into the profile
  (never the tool, which is each machine's), so a project is asked once. Outside, the
  flow only reads, and what it reads is data: public trackers carry anyone's text.
  `tests/skills.test.js` fails on a product named in a skill, an agent, the contract or
  a ticket's templates; examples of values stay in the profile's comments and in `docs/`.
- **A ticket is named by its id, however it is given.** `scripts/lib/ticket.js` takes an
  id, a `#42`, an `acme/labels#42` or a link to the same folder, for every script: links
  used to be refused, and a bare `#42` is a comment to the shell. The link goes into
  `understanding.md`, where `/flow:understand` starts, in a session that may not have
  seen it.
- **Shared scripts live once, at the plugin root.** `scripts/init_spec.js` and
  `scripts/run_proof.js` are called from skill and agent text as
  `node "${CLAUDE_PLUGIN_ROOT}/scripts/<name>.js"` — Claude Code substitutes the
  variable in skill and agent bodies. Node only, Windows-safe, no dependencies.
- **The main session decides; subagents type.** The main session (the developer's
  model, e.g. Opus) talks to the developer, opens gates, and owns `state.md`. Bounded,
  decision-free work runs in subagents pinned to cheaper models: `flow:step-executor`
  (Sonnet, effort xhigh) builds `delegate` steps and `flow:step-executor-light`
  (Haiku, effort high) builds `delegate-light` ones — same body, kept identical by
  `tests/agents.test.js`; `flow:diff-reviewer` (Sonnet, read-only) reviews each
  step's change in a fresh context before its gate, and the change `/flow:review` names,
  on three axes kept apart (Spec, Proof, Standards, with a code-smell baseline where the
  project documents nothing), so the author never reviews itself; `flow:plan-reviewer`
  (Sonnet, read-only) reads a ticket's plan in a fresh context before the developer
  approves it; `flow:design-reader`
  (Sonnet) reads the design's screens, a single exported image included;
  `flow:code-mapper` (Haiku, read-only) maps code for `/flow:explore`. Their output is
  a lead the main session checks, never a verdict. `/flow:plan` records who builds
  each step in the step's `Executor` line; `/flow:execute` escalates one model per new
  agent call (light → executor → executor with per-call `model: opus` → inline) when a
  delegated step stalls. Skills never set `model:` in their own frontmatter — that
  switches the main session's model and rebuilds its prompt cache.
- **Phase boundaries follow what the next phase reads.** A phase ends once whatever the
  developer said that shapes later work is on disk. Up to the plan (understand, design,
  explore) the next phase builds on the conversation, so it continues in the same
  session unless that has grown long (design suggests `/clear` after opening
  screenshots). From the plan on (each step, verify, ship) phases work from
  self-contained specs, so they hand off with a `/clear` suggestion. The rule lives in
  `CONVENTIONS.md`; each handoff states its own case.
- **State changes through a script, never by hand.** `scripts/state.js` (`show`, `diff`,
  `fresh`, `phase`, `set`, `add-step`, `remove-step`, `step`, `gate`, `log`, `normalize`) is the only writer of
  `state.md`: canonical YAML front matter, phase moves forward (back only with
  `--reason`, logged as a regression; execute ⇄ verify is free), steps move one status
  at a time with one in progress. Step specs' Status lines stay in sync, the navigation
  log is appended, and "Where we are" is regenerated.
- **A step's change stands alone, however the ticket is committed.** The ticket's
  `commit` is the developer's choice: `per-step` (the default: a step starts once the
  previous proven one is done, i.e. committed; `--reason` overrides) or `at-end` (steps
  stay `proven` while the next ones are built, and one commit after the last gate makes
  them `done`; `nextMove()` asks for it before verify). Two real tickets chose the
  latter and paid for it in hand-made snapshots. So the state script snapshots the
  working tree itself (`scripts/lib/snapshot.js`: a git tree id built in a temporary
  index, `.specs/` and ignored files left out, the project's index untouched) when a
  step starts and when it is proven, and `state.js diff <step-id>` prints the step's
  files and its `git diff <tree> <tree>`: the gate's file list, and what the reviewer
  reads. `nextMove()` in it is the single source of the "what's next"
  mapping that every phase's handoff, `/flow:status`, and the SessionStart hook report.
  It follows the ticket's `route`: `full` by default, or `short`, which the developer
  chooses for a small, clear change (offered by `/flow:understand`): understand →
  design? → plan → execute → ship, with the plan mapping the change itself and no
  whole-ticket verify.
- **A gate that waits on the approval alone is approved by going on.** After each
  gate the developer typed four things (the approval, word of the commit, `/clear`, the
  next `/flow:execute`), and a session cleared at an open gate had lost what the gate
  showed, since the review's findings reached the disk only with the decision. So when
  nothing is pending but the approval, `/flow:execute` writes what the gate showed and
  the commit draft into the step's Gate and records it with
  `state.js gate <step-id> ready`: the script takes the mark only when each proof of
  the step last passed on the working tree as it is (`scripts/lib/gate.js`), and stamps
  that tree. The developer's next `/flow:execute`, a command only they can type, is
  then the approval: `gate <step-id> approve` makes the step proven while the tree is
  the one the gate showed and the proofs still stand on it, and done when, on a ticket
  committed step by step, its files are in the commit checked out as approved
  (`step <id> done --if-committed` is that check for a step approved in the session).
  Anything pending keeps the step open, which is the maintainer's condition for the
  shortcut: a finding to decide and a question are the session's to know, so it leaves
  the mark off or takes it off (`gate <step-id> pending`); code that changed after the
  gate is the script's, which refuses and names the files. `in-progress` covers a step
  being built and one waiting at its gate, so the difference is a mark the script
  writes, never one a new session infers, and `nextMove()` reads it against the working
  tree in `show` and in the SessionStart hook (`approve step NN`, or `continue` once
  the code moved). The rule is the execute phase's, so the contract is unchanged. The log
  says "approved by the developer" and not how: on the first real ticket the session also
  ran `gate approve` after an answer in the chat, and four of eight steps were logged as
  approved by a command nobody had typed. How is in the step's Gate.
- **What the review finds is fixed before the gate.** On that ticket the developer
  answered "do what you recommend" at each of the first seven steps, and three of their
  gates opened a second time for it. Two of those three fixes changed what the step's spec
  asked, since the spec missed a criterion, so a rule for fixes within the spec alone
  would have saved one round of the three. So `/flow:execute` fixes what it would
  recommend fixing, a departure from the spec included, and the gate shows each departure:
  what the spec asked, what was built, why. The developer still decides what they decided
  before: a criterion, an entry of `decisions.md`, a result a user would see that nothing
  on disk settles, and each finding the session would accept or defer. The saving is one
  wait per such step (10 to 33 minutes of the 322 that ticket's build took), not proof
  time: the fix and its proofs run either way. On a step whose spec misses a criterion
  (`execute-fixes-findings-before-the-gate`), 0.9.1 fixed it before the gate in 1 run of
  3 and brought it to the developer as a question in the other two; now 3 of 3.
- **Evidence is recorded by a script, not retyped.** `run_proof.js` runs each proof
  command, saves the full log under `.specs/<ticket-id>/evidence/`, and appends command,
  exit code, and last lines to the step spec (or, for the target `ticket`, to
  `verification.md`). Recorded evidence cannot be edited afterwards, so the runner masks
  secrets first (`scripts/lib/redact.js`: secret-named env var values, auth headers,
  `key=value` credentials, URL credentials, private keys, known token formats) and the
  entry notes the count.
- **A proof is written once and run by its number.** The runner took its command as an
  argument, so every run typed the proof again inside a quoted string. A run of the
  whole flow recorded one proof as two different commands (the `\` before a `$` lost,
  both exiting 0), and a red run of a narrower command than any in its spec; a real
  ticket's verify failed on a command wider than the step's own. So a step's Proof is a
  numbered list, each item starting with its command in backticks
  (`scripts/lib/proofs.js` reads it, with the marks `red first` and `expect <code>`
  beside the command; fenced blocks and the lists earlier plans wrote are read too), and
  `run_proof.js <ticket-id> <step-id> --proof <n|all>` runs what is written there;
  `--list` prints what the runner reads, `ticket --proof <step-id>:<n>` records a
  step's proof as a whole-ticket entry, and the criteria table names a proof by its
  number. An entry run by number carries a `Proof:` line after its result; `--cmd`
  stays for baselines, whole-ticket runs no step holds and a check made for the
  occasion, recorded without it. `--proof all` is one call, so a step costs fewer
  executor turns than before, not more. (On the first real ticket the executors used it in
  4 of 61 runner calls; they run proofs one by one, or side by side.)
- **What a command prints before the ticket is kept while it still exists.** The
  rehearsal's PR draft described a new column in words; the reviewer of a visible
  change looks for the two outputs. The untouched tree is the only moment the old one
  exists, and the plan's baseline already runs there. So where a ticket changes what a
  command prints, the baseline takes one plain run labelled `before: <what>`, and at
  ship `run_proof.js <ticket-id> ticket --after all` runs each of those commands again,
  as recorded, into `verification.md`; the draft shows both. One fast run per output,
  none per step; a screen or a slow run stays the developer's to capture.
- **A proof runs in the shell it was written for.** Proof commands are written in the
  session's shell, bash; the runner used the platform's (`/bin/sh`, with no process
  substitution; `cmd.exe` on Windows, where a `P=…; git diff …` proof failed for its own
  sake and Git Bash printed nothing into the runner's append-only log handle). So
  `scripts/lib/shell.js` picks bash where it finds one (Git Bash on Windows, never WSL's
  launcher) and the platform's shell otherwise, and on Windows takes the output through
  pipes and writes the log itself. `FFLOWW_PROOF_SHELL=default` restores the earlier
  behavior exactly, or names another shell. The choice is unit-tested with the platform
  injected and the pipe path runs in the tests on POSIX; it has not run on a real
  Windows machine.
- **A proof has to be able to fail.** A proof's exit code is its verdict, and three real
  tickets showed how it lies: `! tool` passes when the tool is missing, a search skips
  what it should read, a test passes without the change. So the runner records the
  expectation beside the result (`--expect <code>` for a proof that passes on another
  code, `--red` for a run before the change, which has to fail) and notes what an exit
  code can hide: a command chained with `;`, `||` or a pipe, a command negated with `!`,
  a command the shell did not find, a red run that passed. `/flow:plan` runs each kind of
  proof command once on the untouched tree (the baseline, target `plan`, recorded in
  `plan.md`) and marks `red first` only the proofs of new behavior that are fast enough
  to run twice, the developer saying what fast is; guards and slow proofs run once.
- **A snapshot survives what runs beside it.** Four real tickets lost the `Tree:` of 42
  runs, all of them among the 152 that overlapped another run and none of the 641 that ran
  alone. In a project that versions `.specs/`, the snapshot adds everything and takes
  `.specs/` out, and `git rm --cached` refuses a file that changed in between: the log
  another runner was writing. The first version hid git's error, so the ticket's retro
  proposed a second try, which measured 15 of 30; `-f`, on the temporary index alone, gives
  30 of 30. Since 0.9.0 a gate needs the tree, so each loss cost a proof run again. A
  snapshot git still refuses now says so in the entry and on the console
  (`Tree: not recorded (<git's line>)`), and `gate.js` names a run without a tree for what
  it is instead of calling it other code. Entries are appended without a lock; 94 runs side
  by side lost none.
- **Evidence is about a tree.** A ticket's proofs ran on a base that was 48 commits behind
  by the time it shipped, 99 a day later, and its code changed after the verify gate with
  only a partial re-proof. So `run_proof.js` stamps each entry with the working tree the
  proof ran on (the same snapshots, about a third of a second per run), and
  `state.js fresh` (`scripts/lib/freshness.js`, read-only) reports the base as of the
  last fetch (the profile's `Base branch`, else the remote's default): commits behind,
  files changed on both sides, and a `git merge-tree` dry run on the work as it is,
  committed or not; then which whole-ticket proofs ran on the tree as it is now and
  what changed since the others. `/flow:verify` reads it before the whole-ticket proofs,
  so a rebase comes before them and not after; `/flow:ship` reads it before the draft.
  The flow fetches the base and reports; rebasing, merging and proving again stay the
  developer's call.
- **Every acceptance criterion has a proof or a named gap.** `plan.md` holds a table,
  **Criteria and proof**: per criterion, the level of its proof (`runtime`, `test`,
  `construction`, `manual`), the step and its proof by number (a run no step holds is
  written out), or `gap` with the reason, which
  the developer accepts at plan approval. Real tickets planned an end-to-end run for an
  environment that could not reach the feature, closed verify with gaps nobody had
  chosen, and failed a verify on a command wider than the step's own. So the plan reads
  reachability from the code before it plans a runtime proof, and `/flow:verify` runs
  the table as written.
- **What a gate decides stays decided, and what it defers arrives.** A review finding
  accepted with "a later step handles it" never reached that step on a real ticket,
  and was found again after ship. So the Gate records each finding's outcome (fixed,
  accepted, rejected, deferred to step NN), and a deferred one is written into that
  step's spec in the same turn, as a `Carried from step NN` line under Changes and a
  command under Proof; the reviewer reads it as part of what the step has to do, and
  `/flow:verify` names one that was never taken up.
- **People outside the session are part of the flow's inputs.** One ticket's design
  reached the feature's owner only in the PR, and a step was built on a question still
  open with them: a regression after ship, and half a step reverted. `/flow:understand`
  asks who else has a say (`Owner:` in `context.md`); `/flow:plan` drafts
  `decision-summary.md` for the developer to send before the build, puts a step that
  rests on an open question last, and logs a build that goes on without a reply.
  Sending and waiting are the developer's call.
- **A claim that decides is measured.** The same ticket rejected its best option on an
  engine behavior nobody had run, read in one file while the behavior lived in another.
  `/flow:explore` checks a claim that would rule an option out before writing it as a
  fact: a behavior by a probe kept under `.specs/<ticket-id>/spike/`, an absence by a
  search of the whole repository; one it could not check is marked `unverified`. Only
  deciding claims pay this, so the map's other claims still rest on lines read.
- **The plan is where the developer approves first.** Nothing in the flow named an
  approval in understand, but its skill had each draft criterion confirmed and ended the
  turn on every open question, so the maintainer met one there on every ticket. Four real
  tickets show what it bought: answered at understand, 21 of 21 recommendations came back
  as a plain "ok"; carried to the plan, with the code read and options measured, 3 of 14
  were changed by the developer and one of 9 by a measurement of explore. So
  `/flow:understand` writes what the ticket leaves open as a premise (what the ticket
  says, the answer the work goes on with, its basis), draft criteria stay marked, and
  `/flow:plan` puts all of it to the developer in one message with the approach. It still
  stops where the answer changes what the next phase does: a ticket it could not read, two
  readings that send explore to different code, whether there is a design. The approval
  itself comes last, on the plan as the check and the cold reading left it: in the first
  real ticket on 0.9.1 the yes was given to an outline (a hook of the maintainer's own
  setup has any plan shown as a draft first), 13 choices were made after it, and one of
  them was reversed at a gate. An earlier yes settles what it showed and nothing since.
- **What the plan decides alone reaches the developer, and a recommendation says what
  it rests on.** A run of the whole flow on a fixture whose developer's knowledge was
  written down first (`evals/fixtures/shedbook/developer.md`) showed both. Explore left
  three points "for the plan"; the plan asked one, settled another inside a step spec (a
  line telling the builder to leave a calculation alone) and picked one of the project's
  two test styles without a word: both against what the developer wanted, and neither
  ever put to them. And `/flow:understand`'s questions came with recommendations in one
  tone, whether they rested on the ticket or on nothing; the one that rested on nothing
  chose the wrong reading. So `/flow:explore` names where the code does the same kind of
  thing in two ways and lists, under **For the plan**, the choices the options leave
  open; `/flow:plan` asks each one or lists it in `plan.md` under **Decided without
  asking**, with its basis, and shows the list at approval; and a question comes with
  what the ticket says on the point, its recommendation naming what it rests on or
  called a guess. The rule belongs to these phases, so it lives in their skills and the
  two templates, and the contract is unchanged.
- **A pair that explore names is a line the plan asks.** The rule above held in halves.
  Of 14 explorations of the shedbook ticket on 0.8.0 and 0.9.0 (one skill text), 12
  named the project's two test styles under Notes and 8 gave the choice a line under
  **For the plan**, the list `/flow:plan` takes its questions from. The six whose
  traces were kept had all read both reports' tests whole, so nothing was missed for
  lack of reading; and the case's judge, asked both halves in one sentence, passed two
  of the four that had only named the pair. The pair every run listed sits in the code
  the ticket changes (a hand count beside its helper). The one that slipped is in what
  the change writes beside its behavior, its tests, which the map held as files the
  change would break. So finding what the project does in two ways is a step of its
  own in `/flow:explore`: it goes over what the change will write (tests, a setting, a
  file, a line of output, a doc entry) as examples to follow, sets the nearest ones
  side by side, and gives each pair it names under Notes a line under **For the
  plan**; the template says the same where the list is written. After: 16
  explorations of 16, in the same time and at the same cost (about 91 s and US$ 0.35),
  with that list between two and three lines longer (8.1 to 10.7 on average). The
  case grades the halves apart, the second by a pattern inside the section. On a
  second, smaller project (`rota`: how commands word what they say, and where they are
  documented) 0.9.0 already named and listed both pairs, 6 runs of 6, and still does:
  that case guards the rule and does not measure the change. Not measured: an
  exploration large enough to dispatch mappers (no run did), and the skill's edit
  apart from the template's. On real tickets it held for one of two: with seven pairs the
  list had one line, "Each pair above: which of the two ways", and how the page is told of
  a change was then decided inside a step, on no list. So the skill and the template ask
  for a line per pair and say why one line for all does not serve; no fixture has that
  many pairs, so this is unmeasured.
- **A plan is read cold before it is approved.** Every later review compares the work
  with the plan (a step's reviewer with its spec, verify with the criteria table), so
  what is wrong in the plan passes all of them, and its author reads it with the
  conversation in mind. Real tickets paid for that at the gates: claims of "only" that
  were not, one proof's limit raised at seven gates before its criterion became
  `manual`, a test filter that selected none of the edited tests. So `/flow:plan` ends
  with two readers. `scripts/check_plan.js` reads what the disk can confirm or deny
  (specs against the state, every cited `path:line`, the criteria table's rows with
  their steps and proofs by number, the baseline), and the plan corrects it. Then, on
  the full route, `flow:plan-reviewer` reads the plan once, on four axes kept apart
  (Claims, Criteria, Decisions, Steps), with a probe that writes nothing where reading
  cannot settle a claim. On the shedbook plan as a run of the whole flow wrote it, nine
  readings out of nine found a claim of exploration that a probe on a later date
  contradicts (step 02 would have made a report crash on it), a criterion a hard-coded
  value passes, which that run's own step review found only after the build, and a
  choice the record does not hold; with seven flaws seeded, nine out of nine named the
  same six and none the seventh, a clause of a criterion that nothing proves. About two
  minutes and US$ 0.40 a ticket, and no run per step. It reports and the main session
  checks: each finding ends corrected, with the developer or dropped, recorded under
  **Review** in `plan.md`, and approving stays the developer's. The profile's
  `Plan review` switches the reading off, or on for the short route too.
- **A port's spec is the code it mirrors.** A step spec told a port to upper-case a
  value the legacy code does not, and the review, which compares the change with its
  spec, could not see it. `skills/plan/PORT.md`, read only for ports (like explore's
  `BUG.md` for bugs), has each transformation cite its legacy line, lists what has none
  as new behavior for the developer to accept, and proves parity by comparison.
- **What a project teaches the flow is kept once.** `.specs/PROJECT.md`, the project
  profile (`scripts/lib/profile.js`), holds what every ticket needs and none should learn
  twice: where its tickets and designs live, the proof commands with their flags and
  durations, where a fast proof ends, whether its plans are read cold, the commit
  policy, the base branch and the PR
  format. `init_spec.js` writes it once, empty, and it is the project's once it holds
  anything: only an empty one from an earlier version is replaced, recognized from
  `scripts/history/profile/`. While it is empty (the `Tracker` and `Designs` lines, which
  the phases write on their own, aside), the scaffolder ends by listing what the
  repository shows (`hints()`: the remote's host without its credentials, the ticket ids
  recent commits cite, the remote's default branch, pull-request templates, manifests and
  proof-like scripts, CI files, recent commit subjects), and `/flow:start`
  proposes the first values from it in one message, writing only what the developer
  confirms; a dated note under Notes ends the offer for a developer who declines. The
  script lists and the session proposes: which script is the test, and the commit
  policy, are not a script's call. The scripts read only its settings, lines written `- Name: value`: a new
  ticket takes its `Policy`. `/flow:plan` starts the proof strategy from it and writes
  back what the baseline measured; `/flow:ship` drafts the PR in its `Format`, else in a
  pull-request template the repository holds, else in the flow's own; `/flow:retro`
  proposes changes to it.
- **A step's proof is sized to the step.** One real ticket ran a 7–15 minute suite about
  twenty times, and two steps of another ran out of executor turns waiting on a build
  and an end-to-end run. So a step's Proof holds the tests of what it changes and the
  guards that are fast; a slow run happens once for the ticket, at `/flow:verify` (in the
  last step on the short route), and a runtime tail is a step of its own, built inline.
  The developer's line for fast (`Fast ends at`, in the profile) serves this and
  `red first` alike. The bar for any new rule is the same: it adds no slow run per step.
- **A cleared session resumes from disk.** A `SessionStart` hook
  (`scripts/session_start.js`) adds one line per ticket that is not done — phase, step,
  next move from `nextMove()` — on startup, resume, `/clear`, and compaction. It adds
  nothing in a project without `.specs/`, so the `/clear` the flow suggests from the
  plan on costs no re-orientation.
- **Earlier records are upgraded, not abandoned.** `scripts/upgrade.js`, behind
  `/flow:upgrade`, reports what a project's `.specs/` needs to match the installed
  version; `--apply` makes the mechanical part (an unedited earlier `CONVENTIONS.md` or
  `steps/_TEMPLATE.md` is replaced; a project without a profile gets the empty one; an
  older `state.md` is rewritten by
  `state.js normalize`, which also takes the developer's mapping of values the flow
  does not know, like a step status `blocked`). Local edits on an earlier contract are
  merged with the developer, against the contract they started from. Earlier texts are
  recognized from `scripts/history/<kind>/<digest>.md`, every contract, step template
  and empty profile the flow has written; the current ones are kept there too
  (`tests/upgrade.test.js`), so every release stays upgradable. While work in progress
  meets an earlier record, the SessionStart hook adds one line suggesting
  `/flow:upgrade`. Tickets in phase `done` are history and stay as they are.
- **Guardrails are enforced in code where a rule can be checked.** `hooks/hooks.json`
  runs `scripts/guard.js` on every `PreToolUse` of Bash/Edit/Write/MultiEdit. In any
  session it denies edits to `evidence/` logs, edits that would remove or change a
  `### Run` entry (in a step spec, `verification.md` or `plan.md`), hand edits to
  `state.md`, and hand changes to a step's Status line.
  In the flow's subagents (hook input `agent_type` = `flow:<name>`) it also denies git
  commands that write, `state.js` commands that change the state (`show`, `diff` and
  `fresh` only read it), and changes to a step's Executor line, Gate section or the
  commands of its Proof (notes beside them are free). The main session's git rule stays an
  instruction, because plugin hooks run in every session, flow or not. The guard fails
  open on bad input or internal errors.
- **`/flow:review` works in any git project, on any host.** A utility outside the
  phases: it pins a change to a base and a head with git alone (a pull request's
  branches come from whatever tools the session has for the host, or from the
  developer, and are read without touching the working tree), takes its intent from a
  ticket's `.specs/` when there is one, or from the pull request and what the developer
  points to, and reports checked findings; posting them is the developer's, so the
  skill names no VCS host. `nextMove()` offers it, optionally, once a ticket of several
  steps is built: per-step reviews against per-step specs miss what spans steps, which a
  real ticket's post-ship review showed.
- **Git and PR steps are suggested, never executed.** `/flow:execute` proposes a
  commit (draft message); `/flow:ship` assembles a PR draft from the specs and
  suggests the push/PR sequence. The package does not assume GitHub/GitLab/Azure or
  any commit convention — that keeps it repo- and platform-agnostic.

## Repository layout

```
ffloww/
  .claude-plugin/
    plugin.json        # plugin manifest: name "flow", version, metadata
    marketplace.json   # marketplace "ffloww", listing this repo ("./") as plugin "flow"
  skills/<name>/SKILL.md   # one skill per phase/utility → /flow:<name> (lean, <500 lines)
  agents/<name>.md         # subagents (model/effort/tools pinned) → flow:<name>
  scripts/                 # init_spec.js, state.js, run_proof.js, check_plan.js, guard.js, session_start.js, upgrade.js
    lib/markdown.js        # evidence-entry format shared by run_proof.js and guard.js
    lib/redact.js          # secret masking for run_proof.js
    lib/snapshot.js        # working-tree snapshots as git tree ids, for state.js
    lib/profile.js         # the project profile (.specs/PROJECT.md): its template, settings and hints
    lib/ticket.js          # the ticket id behind an id, a #42 or a link, for every script
    lib/freshness.js       # the base's drift and the proofs' trees, for state.js fresh
    lib/shell.js           # the shell a proof runs in (bash where found), for run_proof.js
    lib/proofs.js          # the commands and marks of a step's Proof section, for run_proof.js and guard.js
    lib/gate.js            # what a gate can be checked for: the proofs on a tree, the step's change in HEAD
    lib/history.js         # recognizes the texts earlier versions wrote (init_spec.js, upgrade.js)
    history/               # every CONVENTIONS.md body, step template and empty profile shipped, by digest
  hooks/hooks.json         # PreToolUse → guard.js; SessionStart → session_start.js
  tests/                   # node --test tests/*.test.js (no dependencies)
  evals/                   # claude plugin eval cases: behavior of the commands (see evals/README.md)
  docs/                    # product docs (concept, the flow, specs & state, install, reference)
  README.md  CLAUDE.md
```

The whole repository is the plugin: Claude Code loads `skills/`, `agents/`, and
`hooks/hooks.json` from the root. `CLAUDE.md` and `docs/` are for
maintainers and readers; plugins do not load them as context.

## Plugin dev loop

```bash
node --test tests/*.test.js         # scripts, plus the skill/agent contracts (skills, agents tests)
claude plugin eval . --scaffold --trust-plugin --ablation none --model sonnet --no-publish --allow-tools Bash Edit Write
claude plugin validate .            # plugin.json + marketplace.json
claude plugin validate ./skills --strict && claude plugin validate ./agents --strict
claude --plugin-dir .               # load this working copy for a session; /reload-plugins after edits
claude --plugin-dir . plugin details flow   # component inventory + projected token cost
claude plugin tag .                 # release tag flow--v<version> (checks plugin.json vs marketplace)
```

`claude plugin validate . --strict` always reports the warning that `CLAUDE.md` at the
plugin root is not loaded as context, which is expected here; its plugin-directory
checks also flag the missing icon and privacy policy URL. Change a skill's behavior
with the evals before and after (`evals/README.md` shows how to compare two versions).
For a headless smoke test, run a skill in a scratch git repo:
`claude -p "/flow:start TEST-1" --plugin-dir <this repo> --strict-mcp-config --model haiku --allowedTools "Bash(node *)"`.

Release: bump `version` in `.claude-plugin/plugin.json` — consumers on a pinned
version stay on it until it changes — then tag. A change to `CONVENTIONS_TEMPLATE`,
`STEP_TEMPLATE` or `PROFILE_TEMPLATE` saves the new text under `scripts/history/` (the
failing test names the file), so projects on that version can upgrade from it.

## Systems outside the repository

The plugin declares no MCP server. Until 0.6.0 it bundled `azure-devops` and `figma`, which
started for every team: with no organization set, the first still connected and exposed 44
tools that could only fail, and either one gave way to a copy the developer had already
configured. `docs/install.md` says how to connect the common systems. The evals stand in
for them with mocks (`evals/<case>/mocks/<server>/<tool>.md`), which `claude plugin eval`
registers under the name a developer's own server would have.

## Build status

Done: `.specs/` scaffolding, all `/flow:*` skills, model-routed subagents, the proof
runner, the Claude Code plugin packaging (replacing APM), the guard hook, and the state
script, the `delegate-light` (Haiku) executor tier, user-invoked phases, secret
masking in the runner, a self-refreshing `CONVENTIONS.md`, the eval suite, the
independent diff reviewer before the gate, `/flow:upgrade` for records earlier
versions wrote, `/flow:review` for any change, in any project, and, from three real
tickets' retros, proofs that have to be able to fail (baseline, `red first`, `--expect`,
runner notes), per-step snapshots with a commit policy, the project profile, proofs
sized to the step, a PR draft in the project's format, evidence freshness (the tree
each proof ran on, the base's drift), the criteria-and-proof table, gate outcomes with
carried findings, the owner's decision summary, measured deciding claims, the port
branch of the plan, the retro's feedback for the flow, bash as the proof runner's
shell, a profile whose first values `/flow:start` proposes from the repository, and
skills that name no product (the tracker and the design tool settled by evidence, read
with whatever the session reaches, and learned once), and, from a run of the whole flow
on the shedbook fixture, the plan's own choices listed for the developer at approval,
recommendations that name what they rest on, proofs run by their number in the step
(`--proof`, so a command is written once) and, for a ticket that changes what a
command prints, its output before and after in the PR draft, and a gate that waits on
the approval alone approved by the developer's next `/flow:execute` (recorded and
checked by the state script; anything pending keeps the step open), and a plan checked
against the disk and read cold by `flow:plan-reviewer` before the developer approves
it, and each pair of ways `/flow:explore` names listed for the plan (a step of its own,
over what the change writes beside its behavior), and, from the first real ticket on
0.9.1, snapshots that hold with proofs side by side, the review's fixes made before the
gate, and one approval at the plan, understand going on with premises. Next: a run of the runner on a real
Windows machine (Git Bash found, output through pipes), which the tests here cannot give.
