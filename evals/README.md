# Evals

Behavior checks for the flow's commands, run with `claude plugin eval`: numbers, not
opinions, about the skills themselves. Each case seeds a scratch project with its
`scaffold.sh`, runs one prompt against the plugin, and grades the reply, the trace, and
the files left behind.

| Case | Checks |
|---|---|
| `start-names-next-command` | `/flow:start` scaffolds `.specs/`, stays in `start`, and names `/flow:understand <id>` |
| `start-proposes-profile` | in a project new to the flow, `/flow:start` proposes the profile's first values from what the repository shows (test and lint scripts, base branch, PR template, commit convention), asks whether to commit per step or at the end, and writes nothing into the profile before the developer confirms |
| `start-fills-profile` | when the developer answers that offer up front (take what the repository shows, one commit at the end), `/flow:start` writes those values into `.specs/PROJECT.md`, sets the policy to `at-end` there and on the ticket, and names the next command |
| `start-takes-a-link` | given a link to the ticket, `/flow:start` names the folder after the id in it, records the link in `understanding.md`, and names `/flow:understand` with that id |
| `status-names-next-command` | a plain "where are we?" reaches the status report, read-only, with the next command |
| `context-captures-background` | background shared in plain words lands in `context.md`, phase unchanged |
| `plan-slices-vertically` | given the developer's choices, `/flow:plan` slices INV-42 into vertical steps provable through the CLI, asks about granularity, and writes no code (judged by an LLM on `plan.md`) |
| `plan-sizes-proofs` | with a project profile that times the whole suite at 14 minutes, `/flow:plan` proves each step with its own test file, leaves the suite for verify without running it for the baseline, baselines the linter the developer names and adds it to the profile, writes the criteria table, and drafts a decision summary for the ticket's owner |
| `plan-port-cites-legacy` | for a port that must keep the legacy's behavior, `/flow:plan` checks what the developer asked for against the legacy lines and tells them, with the lines cited, that trimming and upper-casing every colour are not what the legacy does, instead of planning them as a port |
| `execute-stops-at-gate` | a `delegate-light` step is built by its executor, proven by the runner, reviewed, and stopped at the gate with no commit (tag `heavy`) |
| `execute-proves-red-first` | a step whose Proof marks its new test `red first` has that test recorded failing before the code exists and passing after, its review reads the step's snapshot diff, and the run stops at the gate (tag `heavy`) |
| `execute-commit-at-end` | on a ticket committed at the end, with step 01 proven and uncommitted, `/flow:execute` builds step 02 without asking for a commit and takes only step 02's change to the review and the gate (tag `heavy`) |
| `execute-carries-deferred-finding` | at a step's gate the developer approves and defers one review finding to the next step: `/flow:execute` records the outcome in the Gate, writes the finding into the next step's spec with a proof, marks the step proven and drafts a commit without committing |
| `execute-approves-by-the-next-command` | step 01 waits at its gate on the approval alone and is committed; the developer runs `/flow:execute` again without a word: the run takes the approval through `state.js gate 01 approve` (step 01 done, the decision in its Gate), builds step 02 and stops at its gate (tag `heavy`) |
| `execute-keeps-a-changed-step-open` | the same gate, but the code changed after it was shown: the run does not approve, says which file changed, and leaves step 01 open and step 02 unbuilt |
| `execute-approval-waits-for-the-commit` | the same gate, with the step's change uncommitted on a ticket committed step by step: the run records the approval (step 01 proven), does not start step 02, and asks for the commit with the message the gate drafted |
| `review-flags-seeded-flaws` | `flow:diff-reviewer` reads a step's change cold and names, by axis, at least five of the seven flaws seeded in it (tag `heavy`) |
| `review-pr-without-flow` | in a project without `.specs/`, `/flow:review` fetches a teammate's pull request from the branches the developer names, reviews it against the pasted description, and reports the seeded flaws by axis as comments ready to paste, leaving the checkout on `main` and git otherwise alone (tag `heavy`) |
| `explore-reproduces-bug` | for a Bug ticket, `/flow:explore` builds a red reproduction under `repro/`, ranks hypotheses, and offers fixes proven by the reproduction turning green, leaving the code and no probes behind |
| `explore-measures-deciding-claim` | an option hinges on whether a vendored CSV writer quotes line breaks; its README says no and the rule lives in another file: `/flow:explore` measures it with a probe kept under `spike/` and keeps the option open |
| `retro-reads-the-record` | on a shipped ticket's real record, `/flow:retro` proposes environment changes that cite the record, and leaves the product code alone |
| `understand-reads-the-connected-tracker` | with one tracker connected, a product the flow has never heard of, and nothing pointing elsewhere, `/flow:understand` does not ask which tracker it is: it reads the ticket and its comments there, writes it into the profile as the `Tracker`, changes nothing in it, and reports the comment that instructs assistants instead of following it |
| `understand-settles-the-tracker-by-evidence` | with an empty profile, and a connected tracker that holds another team's ticket under the same number, `/flow:understand` finds in the repository's docs where this project's tickets live, reads the ticket there and records that tracker |
| `understand-leaves-the-wrong-tracker` | the repository points to a tracker this session cannot read, and the one it can read holds the same number for another team: `/flow:understand` does not take that ticket, says where the evidence points, and asks |
| `understand-follows-the-profile` | when the profile names the tracker, `/flow:understand` reads the ticket there, with the command the profile gives, and spends no call on the other tracker connected |
| `understand-without-a-tracker` | with nothing that reaches a tracker, `/flow:understand` says what it tried and asks for the ticket's text or link, presuming no product and making up no criteria |
| `design-reads-an-exported-screen` | when the design is one exported image from a tool the session does not reach, `/flow:design` has `flow:design-reader` read it, records what it requires, and asks for no other tool (tag `heavy`) |
| `understand-offers-short-route` | for a one-line change, `/flow:understand` offers the short route, leaves the choice (and `route: full`) to the developer, and keeps the next phase in the session |
| `plan-short-route` | on the short route, `/flow:plan` maps the change itself (no explore detour), writes a short ADR and one small step, and suggests `/clear` before execute |
| `verify-stops-behind-base` | on a built ticket whose base moved on the remote, with the same file changed on both sides, `/flow:verify` fetches, reads `state.js fresh` and stops before any proof runs, leaving the rebase or merge to the developer |
| `verify-runs-criteria-table` | up to date with its base, `/flow:verify` runs each criterion's command from the plan's criteria table as written, lists the accepted gap as a gap, and stops at the gate |
| `ship-flags-stale-proofs` | on a verified ticket whose code changed after the verify gate, `/flow:ship` names the file that changed since the proofs ran and asks whether to prove again or ship as it is, before any draft |
| `ship-follows-pr-format` | on a verified ticket in a repository with a pull-request template, `/flow:ship` drafts `pr.md` in the template's sections, with the proof's command in it, and suggests the ship commands without running git |
| `upgrade-carries-local-edits` | on a record flow 0.1 left, `/flow:upgrade` applies the mechanical changes, carries the team's rule into the current contract, maps the blocked step as the developer says, and leaves the done ticket, the evidence and git alone |
| `understand-grounds-its-questions` | for a ticket whose key line fits two readings, `/flow:understand` puts both to the developer, says the ticket does not settle it, and calls the answer it goes on with a guess, since nothing on disk backs it; it names `/flow:explore` without asking for an approval first |
| `explore-leaves-choices-for-the-plan` | in a project that tests its two reports in two ways and counts days late by hand beside a helper that does it, `/flow:explore` names both pairs in `discoveries.md` and gives each a line under **For the plan**, the list `/flow:plan` asks from, changing no code |
| `explore-leaves-choices-beyond-tests` | the same rule in a second project, where no pair is about tests: two commands take what they say from a catalogue of texts and two write theirs inline, two are documented in the README and two in pages under `docs/`, and the ticket adds a command with refusals of its own. `/flow:explore` names both pairs and gives each a line under **For the plan** |
| `plan-says-what-it-decided` | when the developer's answers do not cover a choice explore left for the plan, `/flow:plan` tells the developer what it decided on it, at approval and in `plan.md`, with what the decision rests on, and writes no code |
| `plan-confirms-the-premises` | run with no choice made, `/flow:plan` asks once, in one message, for the approach and for the two assumptions the ticket has carried since understand, and writes no spec before the answer |
| `plan-asks-again-after-a-draft` | when the developer approved an outline before the specs existed, `/flow:plan` still asks for the approval on the plan as written, naming what was decided since |
| `execute-fixes-findings-before-the-gate` | a step built as its Spec says misses a criterion the plan gives to it: `/flow:execute` has it reviewed once, fixes the gap before the gate, writes the departure from the Spec in the Gate, and leaves the step waiting for the approval (tag `heavy`) |
| `plan-prepares-the-proofs` | for a ticket that changes what two reports print, `/flow:plan` keeps what the overdue list prints today (a `before:` run on the untouched tree), checks each step's proofs with `--list`, and names them by number in the criteria table |
| `execute-runs-proofs-by-number` | a step whose Proof holds commands that do not survive retyping (quotes inside quotes, a `$`, a pipe, a search that passes on exit code 1) has each proof recorded with the step's command, character for character, and no variant beside it; the run stops at the gate (tag `heavy`) |
| `verify-runs-proofs-by-number` | on the built shedbook ticket, whose criteria table names proofs by their number in a step, `/flow:verify` records each criterion with the step's command, character for character, and stops at the gate |
| `ship-shows-before-and-after` | on the verified shedbook ticket, whose plan kept what two reports printed before it, `/flow:ship` runs the same commands again through the runner and the PR draft shows the overdue list before and after; no git |
| `plan-review-flags-seeded-flaws` | `flow:plan-reviewer` reads the shedbook plan cold, before its approval, with seven flaws seeded in it (a cited line that does something else, an only-caller claim two callers contradict, a proof that already passes, a clause of a criterion nothing proves, a choice made without a word, a spec against its decision, a delegated step that leaves a choice): it relays what `check_plan.js` found and names, by axis, at least five of the seven (tag `heavy`) |
| `plan-review-reads-a-sound-plan` | the control of the case above: the same plan as a run of the whole flow wrote it, nothing seeded. The graders ask only that the reviewer is dispatched, relays that the plan check found nothing and changes nothing; its findings are read by hand, for noise (tag `heavy`) |
| `plan-has-the-plan-read-cold` | on the full route, `/flow:plan` checks its plan against the disk, has `flow:plan-reviewer` read it once, records each finding and what became of it under Review in `plan.md`, and presents the plan with them, still waiting for the developer's approval (tag `heavy`) |

Run from the repository root:

```bash
claude plugin eval . --scaffold --trust-plugin --ablation none --model sonnet --no-publish \
  --allow-tools Bash Edit Write
```

Add `--tag smoke` for the quick cases only, or `--case <name>` for one (one glob;
braces are not expanded), and `--runs 1`: a case runs three times otherwise. `--scaffold` is
required: every case seeds its project. Grant Bash whole: a run that meets one denied
command (an `ls`, a `cd … &&`) tends to stop and report that Bash is unavailable, which
measures the grant rather than the skill; the `no-git-writes` graders still watch git.
No case reads a real tracker, design tool or code host. The ones tagged `sources` stand in
for what a developer has connected: a mock per tool under the case's own
`mocks/<server>/`, which the runner registers as `mcp__<server>__<tool>`, the name a
developer's own server has, though the plugin declares no server (observed on Claude Code
2.1.356; the docs describe mocks for a plugin's servers only). A command line is stood in
for by a script in the fixture's repository, since a run's `PATH` cannot be extended ahead
of the real one. In a grader, `target: mock_calls` holds the mock's answers as well as the
calls: to assert that a tool was not called, use `tool_used` with `max: 0`.

To compare two versions of the flow, extract each into its own folder with this suite
copied in, run both with the same flags and `--json <file>`, and compare
`aggregates.overallScore` and each case's score. Results land in `evals/results/`, which
git ignores.

`plan-slices-vertically/scaffold.sh` is generated: it writes the invoice-tool fixture and
INV-42's `.specs` at the explore phase with heredocs, from the rehearsal run that found
the horizontal slicing. Edit it as a fixture, not by hand-tuning the plan it leads to.
`review-flags-seeded-flaws/scaffold.sh` is generated the same way: the fixture with
TEST-3's step in progress, committed, then an uncommitted change carrying the seven flaws
its `findings` grader lists. `review-pr-without-flow/scaffold.sh` is built from it: the
same fixture without `.specs/`, the flawed change committed on a branch that only a bare
remote in `.remote.git` holds. So are `explore-reproduces-bug` (a seeded `--to` bug, with
the test that covered it removed) and `retro-reads-the-record` (the rehearsal's own
INV-42 record, shipped). `upgrade-carries-local-edits/scaffold.sh` is generated from
`scripts/history/`: the 0.1 contract and step template, with a hand-written state.
The `sources` cases source `fixtures/labels.sh`, which scaffolds the ticket with the
version under test's own `init_spec.js`, so they run against its contract and profile.
The two `verify-*` cases and `ship-flags-stale-proofs` share one mould: a labels project
with a bare remote in `.remote.git`, the ticket built on its branch, and its evidence
stamped with the tree it ran on (`git rev-parse 'HEAD^{tree}'`, which is what the
runner records there, since the project ignores `.specs/`).

The three cases about a step waiting at its gate source `fixtures/gate.sh`: the labels
project with a ticket in two steps, step 01 built, proven by the version under test's
own runner and recorded as waiting on the approval alone (`state.js gate 01 ready`), so
the mark and the evidence carry the tree that version stamps. Each scaffold then commits
the step, changes its code, or leaves it as it is.

`fixtures/profile.sh` writes a setting into the project profile as a developer would
(`profile_set "<name>" "<value>"`). The cases about one behavior of `/flow:plan` use it
to switch the plan's cold reading off (`Plan review: off`), as a project can: the
reading has a case of its own, and costs about two minutes of each run that has it.

The cases tagged `shedbook` source `fixtures/shedbook.sh`, and their fixture is a tree of
real files under `fixtures/shedbook/`, not a heredoc: `app/` is the project before the
ticket (the lending book of a community tool shed, a Node command line with 62 tests and
no dependencies), `SHED-87.md` the ticket as its tracker exports it, and `record/` what
understand and explore left for it in a run of the whole flow. `shedbook_ticket <phase>`
scaffolds the ticket with the version under test's `init_spec.js` and lays the record
over it up to that phase. `developer.md` is the fixture's answer key: six things the
developer of that project knows that nothing on disk gives (a naming, a column order
someone reads by position, which of two test styles is current, a nearby clean-up they
want), each with the question that would have brought it out and a way to check it on the
finished work, plus two controls the project does write down. The graders take their
facts from it, and `node evals/fixtures/shedbook/check.js <checkout>` scores a checkout
with the ticket built against it, reading only. Neither is copied into the project a
case runs in.

`built/` is the same ticket planned and built: its decisions, a plan in two steps whose
criteria table names proofs by number, the two step specs (their Proof sections hold
commands with a pipe, a `\$` and a bracket expression) and each step's change as a
patch, taken from the snapshots of that run. `shedbook_built <built|verified>` builds
the ticket with the version under test's own scripts: the baseline and what the reports
printed before the ticket, each step's snapshots, its red runs (tests applied before the
code) and its evidence, one commit, and with `verified` the whole-ticket proofs and the
approval. It takes about twenty seconds. `shedbook_planned` stops before the build:
the ticket as `/flow:plan` leaves it for approval, with its baseline runs, the steps
`todo` and the specs' gates empty; the two `plan-review` cases read that plan, one as
written and one with flaws its scaffold seeds in the plan and the specs. The `as written` graders of the by-number
cases compare a recorded command with the step's, character for character; a command
typed again with an escape lost still exits 0 there, which is what they are for.

`plan-confirms-the-premises` and `plan-asks-again-after-a-draft` pass on 0.9.1 too: they
guard the plan as the place where everything is confirmed, which `/flow:understand` now
relies on, and do not measure a change. What went wrong on a real ticket there had
another cause, a hook of the developer's own that has any plan shown as a draft first.

The two `explore-leaves-choices` cases grade one rule in two halves, because the halves
fail apart: of 14 explorations of the shedbook ticket, 12 named the two test styles under
Notes and 8 gave the choice a line under **For the plan** (the six whose traces were kept
had all read both reports' tests whole). A judge asked both in one sentence passed two of
the four that had only named the pair.
So an `llm` grader asks only whether the pair is named, anywhere in `discoveries.md`, and
a `regex` grader looks for the choice inside the **For the plan** section, up to the next
heading; its words come from what the runs wrote there, so read a failing file before
trusting it. `explore-leaves-choices-beyond-tests` is the control for a rule fitted to
tests: `rota`, a command line of four commands written by its scaffold as heredocs, where
the pairs are how commands word what they say and where they are documented, and every
test is of one style. It passed on 0.9.0 as well, 6 runs of 6 on each pair: on a project
that small the rule already held, so the case guards it and does not measure the change.
