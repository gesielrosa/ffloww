---
name: understand
description: >
  Read the ticket where it lives and capture its problem, scope, and acceptance criteria.
disable-model-invocation: true
argument-hint: "<ticket-id>"
---

# /flow:understand

Capture *what* must be built and *why*, before any code is explored. This phase writes
`understanding.md`, `context.md` when the developer adds context, and the profile's
`Tracker` while it is empty; exploring the code starts in `/flow:explore`.

## Before you start

Read `.specs/CONVENTIONS.md` and `.specs/PROJECT.md` (the project profile), then the
ticket's `state.md`, `understanding.md` and `context.md`. A ticket without a
`.specs/<ticket-id>/` folder starts with `/flow:start <ticket-id>`: say so and stop.

## Steps

1. **Read the ticket where it lives.** Settle which system holds it, and read it there,
   as **Outside the repository** in the contract says: the link under Ticket in
   `understanding.md` or in the command, the profile's `Tracker`, what the repository
   shows, the only tracker within reach when its ticket is about this repository, and
   only then a question. Bring back its title, link, description, acceptance
   criteria (a field of their own, or a list in the description), comments, and the links
   and images it carries. Many trackers hand the comments over in a call of their own:
   make it, since decisions land there. A ticket found by searching is confirmed with the
   developer.

   Once it is read and its system is known, a profile that names no `Tracker` gets it
   with Edit: the system and its project, on that line under **Tickets and designs** (add
   the section when the profile predates it). The next ticket starts from there.

2. **Capture understanding** into `understanding.md`:
   - **Ticket**: id, title, link, its type (bug, feature or chore, from what it
     describes, with the tracker's own type or label beside it), and when and from where
     it was read.
   - **Problem**: what is actually being asked; scope and explicit non-goals. For a bug,
     the symptom as reported: what happens, what was expected, the steps to reproduce.
   - **Acceptance criteria**: the ticket's own, since they drive the later proof, with
     any its comments add, named as such. Where the ticket has none, or they are
     ambiguous, draft candidates and mark each one as a draft: the developer confirms
     them at the plan.
   - **Open questions**: what the ticket leaves open, each written as a **premise**:
     what the ticket says on the point (its own words, that it is silent, or that a line
     fits two readings), the answer the work goes on with, and what that answer rests
     on, in the ticket or in the record. One that rests on neither is a guess, and says
     so. One that someone other than the developer settles names them. The plan is where
     the developer confirms the premises, with the code already read.

3. **Gather extra context.** Record the background the developer already gave. The
   closing message invites, in a line, what the ticket and the codebase still do not
   carry: links (chat threads, docs, related PRs or incidents), hard constraints,
   out-of-ticket decisions, gotchas, related work, and who else has a say in the
   approach (the ticket's owner, the owner of the area). It is an invitation: the work
   goes on without an answer. Background goes to
   `context.md`, an owner under Related work as `Owner: <name>, <what they decide>`; an answer that refines an acceptance criterion goes into that criterion
   in `understanding.md`, so each fact lives in one place.

4. **Determine design involvement.** Infer it from the work (screens, components, UI
   changes, visual wording); a design link is often missing from the ticket. When there is
   a UI signal, or it is unclear, ask the developer whether there is a design, and for a
   link to its screens or for exported images.
   - Design involved: capture the references given (links, images dropped into `assets/`)
     under the Design section; `/flow:design` reads the exact screens next.
   - No design: write "No design involved".

5. **Size the route.** When the change is small and clear (one sane approach, a few
   files, nothing to compare), offer the short route: the plan maps the change itself
   instead of a separate explore, and the last step's gate leads to ship. The developer
   decides, so the closing message gives both ways on, the one you recommend first, as
   a statement and not a question: their word for the short route and then `/flow:plan`,
   or `/flow:explore` for the full one.

6. **Update state** through the state script, from the project root (`set title` when
   the state still has the id for a title, `set route short` only when the developer chose
   it):

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/state.js" <ticket-id> set title "<the ticket's title>"
   node "${CLAUDE_PLUGIN_ROOT}/scripts/state.js" <ticket-id> set design_involved <true|false>
   node "${CLAUDE_PLUGIN_ROOT}/scripts/state.js" <ticket-id> set route short
   node "${CLAUDE_PLUGIN_ROOT}/scripts/state.js" <ticket-id> phase understand
   ```

## Handoff

The plan is where the developer approves; this phase tells them what it understood and
goes on. Close with:

- the problem and the acceptance criteria in short, the drafts marked, with where the
  ticket was read from and what you added to the profile;
- the premises, one line each: what the ticket leaves open, the answer the work goes on
  with and what it rests on, a guess called a guess. Say that the plan confirms them,
  and that the developer can change any of them now. Where someone else settles one,
  name who, so the developer can put it to them while the work goes on;
- the next command, from the `Next:` line of the state output. On either route that
  command, `/flow:plan` on the short one, builds on this conversation, so it runs in
  this session; `/clear` first only when the session has grown long.

End on a question, and wait for its answer, only where the answer changes what the next
phase does: the ticket could not be read, or which one it is is in doubt; two readings
of it would have `/flow:explore` map different code or lay out different options;
whether there is a design, where the work shows a UI signal. These are rarely more than
two, asked together, each with what the ticket says on the point and your recommended
answer with its basis. Any other question is a premise.
