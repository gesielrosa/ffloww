---
name: start
description: >
  Begin or resume a ticket: scaffold its .specs/ record and point to the next phase.
disable-model-invocation: true
argument-hint: "<ticket-id or link> [title]"
---

# /flow:start

Entry point of the flow: set up the ticket's durable `.specs/` record and point to the
next phase. Reading the ticket itself starts in `/flow:understand`.

## Steps

1. **Collect the ticket** from the command's argument, or ask for it: its id, as the
   tracker writes it, or a link to it. A title is optional: take it from the argument when
   given; otherwise the id serves until `/flow:understand` reads the ticket's own.

2. **Run the scaffolder** for the project root (the current repository root), with the
   ticket as the developer gave it, in quotes:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/init_spec.js" "<ticket>" --root "<project-root>" --title "<title>"
   ```

   It takes the id out of a link or a `#42`, names the folder after it and records the
   link; the id it prints is the `<ticket-id>` of every later command. When it finds no
   id in a link, ask the developer for one and pass the link with `--link`.

   Pass `--title` only when a title was given. The script is idempotent: an existing
   ticket keeps every file and is reported as skipped. It also keeps
   `.specs/CONVENTIONS.md` current, and writes the project profile,
   `.specs/PROJECT.md`, when the project has none; relay any `[warn]` line it prints.

3. **Read the contract and the state**: `.specs/CONVENTIONS.md`, then

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/state.js" <ticket-id> show --root "<project-root>"
   ```

4. **Orient.**
   - **New ticket**: report the ticket folder and the files created. When the current
     branch (`git branch --show-current`) is the default one (`main`, `master`, or the
     remote's), suggest a ticket branch before the first commit, as a command for the
     developer to run (e.g. `git switch -c <ticket-id>-<slug>`).
   - **Existing ticket** (skipped): this is a resume. Summarize the phase, the step
     statuses, and the last navigation entries.

5. **Offer the profile's first values**, while `.specs/PROJECT.md` is still empty: the
   scaffolder then ends with a `[profile]` block listing what it found in the
   repository. From it, and from the files it names, propose the profile in one
   message, each line with the value you recommend, so the developer can accept it in
   a word:
   - the tracker, and how a commit names its ticket, from the remote and the ids the
     history cites (a `#42` closing every subject is often the pull request's number, not
     the ticket's); nothing that settles it leaves the line for `/flow:understand`;
   - the proof commands: which script is the test, the lint and the typecheck, and how
     one test file runs alone. Durations and `Fast ends at` wait for the first plan's
     baseline;
   - the base branch, and the PR format: the template found, or the flow's own draft;
   - the commit message convention the recent subjects show;
   - the one choice that is the developer's alone: a commit per step, or one commit for
     the whole ticket at the end.

   Write what they confirm into the profile with Edit. When they choose one commit at
   the end, set `Policy: at-end` there and, for this ticket,
   `state.js <ticket-id> set commit at-end`. When they would rather fill it as tickets
   go, add a dated line under Notes saying so, which ends the offer. The offer never
   holds the flow: a developer who runs the next command instead gets it again with
   the next ticket.

6. **Name the next command** from the `Next:` line of the state output; the developer
   runs it.
