---
name: ship
description: >
  Draft the PR/MR description from the ticket's specs and suggest the commands to ship it.
disable-model-invocation: true
argument-hint: "<ticket-id>"
---

# /flow:ship

Prepare to ship: turn the ticket's specs into a PR/MR draft and suggest the commands to
ship it. The developer runs them, in their conventions and on their VCS host.

## Before you start

Read `.specs/CONVENTIONS.md` and `.specs/PROJECT.md` (the project profile), then the
ticket's `state.md`, `context.md`, `understanding.md`, `decisions.md`, `plan.md`, the
`steps/` specs (with their evidence), and `verification.md` when a whole-ticket check
was run.

## Steps

1. **Confirm readiness.** Every step is `done`, and each acceptance criterion is met
   with recorded evidence or is a `gap` the developer accepted in the plan's criteria
   table. When something is missing, stop and name the command that closes the gap
   (`/flow:execute` or `/flow:verify`): only proven, approved work ships.

   Then check that the proofs still describe what ships. Fetch the base
   (`git fetch <remote> <branch>`: the profile's `Base branch`, else the remote's
   default) and read the report, from the project root:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/state.js" <ticket-id> fresh
   ```

   - `Proven:` on an earlier tree, with the files under `Changed since:`: the code
     changed after it was proven. Stop here, name the files, and ask the developer
     whether to prove again first (`/flow:verify`, for the criteria those files touch)
     or to ship it as it is; the draft waits for the answer.
   - `Proven: unknown` (proofs recorded before the runner kept their tree, or outside
     git): go on, and say in the handoff that the report could not tell.
   - `Behind:` above 0: say it with the time of the fetch, since it holds only until
     the base moves again. With an `Overlap` or a `Merge` conflict, the ship sequence
     starts with the developer's rebase or merge, and the proofs run again on its
     result before the push.

   Log what it said: `state.js <ticket-id> log "ship: <behind count> behind <base> at <time>; <merge result>; <proofs current or not>"`.

2. **Assemble the PR/MR draft** from the specs alone, for a reviewer who sees only the
   PR. The project's format decides its sections, order and length, and the specs fill
   them. Take the format from the first of these the project has:
   - the profile's `Format` (Pull requests): a template's path, or the shape the
     developer described;
   - a pull-request template in the repository (`pull_request_template.md` at the
     root, in `docs/`, or in `.github/`, `.azuredevops/` or `.gitlab/` and their
     template folders);
   - otherwise, the flow's own draft:
     - **Summary**: the problem and scope (from `understanding.md`), then the smallest
       view that makes the change clear: what the command prints before and after, a
       call tree, a file tree, or a diff sketch.
     - **Approach**: the decision and trade-offs (from `decisions.md`).
     - **Acceptance criteria**: the checklist, each with its proof inline: the
       command, its exit code, and the decisive output line.
     - **Merge danger**: a one-way or two-way door (how hard it is to roll back), and
       the blast radius (what else it can affect).
     - **Steps**: one line each.
     - **Ticket**: its link.

   When `plan.md` holds runs labelled `before: <what>` (what a command printed before
   the ticket), take the other half now, on the tree that ships. The runner runs each
   one's command again, as recorded, into `verification.md`:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/run_proof.js" <ticket-id> ticket --root "<project-root>" --after all
   ```

   The draft shows the two outputs one above the other, under the command that
   printed them, cut down to the lines that changed and a line or two around them when
   the output is long: where the project's format shows how the change looks or was
   tested, and in the flow's own draft, in the Summary.

   In any format, a claim of proof carries the command and its result, since `.specs/`
   may stay out of the repository and a log path proves nothing to the reviewer; a
   format with no room for it gets one line saying where the evidence is kept. A
   criterion left as a `gap` is named as one. The ticket is named the way the profile's
   `Ticket reference` writes it, when it has one, so the tracker links the two. Save the
   draft to `.specs/<ticket-id>/pr.md` and show it to the developer. When they reshape
   it in a way they want every time, offer to record that shape as the profile's
   `Format`.

3. **Suggest the ship sequence**, built from what `git branch` and `git remote -v` show:
   create a branch (a name suggested from the ticket) when the work sits on the default
   branch, push, and open the PR/MR with the draft, as commands for the developer to
   run. Their conventions (host, branch and commit style) decide the final form.

4. **Update state** through the state script, from the project root; once the developer
   confirms it is shipped, move to `done` the same way:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/state.js" <ticket-id> phase ship
   ```

## Handoff

Hand the developer the `pr.md` draft and the suggested commands; they ship it their way.
Once they confirm it shipped and the phase is `done`, name the optional next command
from the `Next:` line of the state output.
