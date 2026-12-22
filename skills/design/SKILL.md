---
name: design
description: >
  Read the screens in scope from the design and record what they require, tied to the acceptance criteria.
disable-model-invocation: true
argument-hint: "<ticket-id>"
---

# /flow:design

The conditional design phase: read the design against the ticket and capture what must be
built visually, before exploring the code. It runs when `design_involved` is `true`, and
writes only `assets/`, the Design section of `understanding.md`, and the profile's
`Designs` while it is empty.

## Before you start

Read `.specs/CONVENTIONS.md` and `.specs/PROJECT.md` (the project profile), then the
ticket's `state.md`, `context.md`, and `understanding.md`. While design involvement is
still unknown, the next command is `/flow:understand <ticket-id>`: say so and stop.

## Steps

1. **Get the design references**: one per screen or component in scope, each as exact as
   the design tool allows, since exact references keep the read precise and cheap: a link
   to the screen itself rather than to the whole file, or an image exported to
   `.specs/<ticket-id>/assets/`. Take the ones already under Design in
   `understanding.md`, and ask the developer for what is missing.

2. **Read the design in a subagent**, whatever the references are, one exported image
   included. Call the Agent tool with subagent_type `flow:design-reader`, passing the
   ticket id, the project root, the links, and the paths of the images in `assets/`. It
   reads them one by one, saves screenshots and exports to `assets/`, and writes the
   **Design** section of `understanding.md`; the large design payloads stay in its
   context. A question it stops with (a reference it cannot read, a conflict with the
   ticket, a missing screen or state) goes to the developer, and their answer goes back to
   the agent.

3. **Check the notes against the design.** Read the Design section and open the saved
   screenshots you need to discuss it with the developer. A note a screenshot
   contradicts goes back to the same agent, which keeps its context. A profile that names
   no `Designs` gets it with Edit, under **Tickets and designs**: the design tool, and its
   file or project.

4. **Update state** through the state script, from the project root:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/state.js" <ticket-id> phase design
   ```

## Handoff

Summarize what the design requires. Then name the next command from the `Next:` line of
the state output. When you opened screenshots in this session, suggest `/clear` before
it: images weigh on the context, and the notes and assets are on disk. Otherwise it runs
in this session.
