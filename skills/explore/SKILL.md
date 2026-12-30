---
name: explore
description: >
  Map the code the ticket touches and lay out options with file:line evidence, for the developer to choose.
disable-model-invocation: true
argument-hint: "<ticket-id>"
---

# /flow:explore

The divergent phase: build a broad picture of the relevant code and surface *options*.
Choosing among them happens in `/flow:plan`, and it is the developer's call. This phase
writes `discoveries.md`; a claim that decides between options adds its probe under
`spike/`, and a bug its reproduction under `repro/`, with probes in the code that are
gone before the phase ends.

## Before you start

Read `.specs/CONVENTIONS.md`, then the ticket's `state.md`, `context.md`, and
`understanding.md`. Until the problem and acceptance criteria are captured, the next
command is `/flow:understand <ticket-id>`: say so and stop.

## Mindset

Diverge before converging: understand the full context, then lay out more than one
viable way forward, keeping the first idea as one option among several. Every claim
about the code rests on a `file:line` reference you have read.

A ticket whose type in `understanding.md` is a **bug** is explored from a red reproduction
first: read [BUG.md](BUG.md) and follow it alongside the mapping, before surfacing
options.

## Steps

1. **Map the relevant code.** Find where the affected behavior lives, how data and control
   flow through it, what it touches (callers, tests, configs), and the prior art to
   follow. Code that fits in a few files is read directly. For anything larger, split
   the mapping into two to four focused questions and, in one message, call the Agent
   tool once per question with subagent_type `flow:code-mapper`, passing the ticket id,
   the project root, the question, and any known starting points. They run in parallel,
   keep their file reads in their own contexts, and each returns a compact map.

2. **Check before you rely on it.** A mapper's entry is a lead until you have read it:
   open the cited lines the options will rest on. Record the map in `discoveries.md` with
   the `file:line` references you confirmed.

3. **Surface options.** Lay out the distinct approaches that satisfy the acceptance
   criteria, each with the approach, pros and cons, and a rough risk/effort read. Keep
   them genuine options; a leaning may be noted, and the choice stays with the
   developer. When the code leaves a single sane approach, record it as the only option
   with the `file:line` evidence that rules out the others, and say so.

4. **Measure what decides.** A claim that would rule an option out, or leave one as
   the only choice, is checked before it is written as a fact; the rest of the map
   stands on the lines you read.
   - A claim about behavior (what a library, an engine, a service or another module
     does when it runs) is measured: a probe under `.specs/<ticket-id>/spike/` that
     runs the real thing and prints what it does, kept there, with its command and
     output in `discoveries.md`. Reading one file of it is not a measurement: the
     behavior may live in another.
   - A claim that something is absent ("nothing calls it", "it has no such option")
     is searched across the whole repository, not only the files read: extensions,
     partial classes, generated code and other languages live elsewhere. Record the
     search and its count.
   - A deciding claim this phase could not check is marked `unverified` beside the
     option it affects, and reaches the developer with the options; a first step in
     the plan can settle it.

5. **Note constraints and gotchas.** Existing patterns to follow, prior art, landmines:
   anything that would shape the choice.

6. **Find what the project does in two ways.** A change writes more than its
   behavior: tests of it, and often a setting, a file, a line of output, a doc entry.
   The map holds these as what the change touches; go through them once more as what
   the change will imitate. For each kind, set the examples nearest the change side
   by side, the neighbouring feature's included, and compare how they do it: how each
   test checks its result, where each file lives, what each function calls. Where two
   differ (two styles of test, two homes for the same kind of file, a shared helper
   beside a hand-written copy of it), name the pair under **Notes**, each side with
   its `file:line`. The code does not say which one is current, so the pair is a
   choice, and the next step lists it.

7. **List what stays open for the plan**, under **For the plan** in `discoveries.md`:
   one line per choice the options leave unsettled and the code does not answer. Each
   pair from step 6 has a line of its own, which names the two ways and asks which one
   the change follows. Seven pairs are seven lines: a single line that stands for them
   ("each pair above") gives the plan nothing to ask, and a pair then gets decided
   inside a step without a word. The rest are of these kinds: a name a user will see,
   where something new goes, a nearby fix the change could take in or leave, and a
   premise under **Open questions** in `understanding.md` that the code or a
   measurement now answers or contradicts, with what was found. `/flow:plan` takes its
   questions for the developer from this list: it asks each line, or decides it in the
   open.

8. **Update state.** With everything saved in `discoveries.md`, set the phase through the
   state script, from the project root:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/state.js" <ticket-id> phase explore
   ```

## Handoff

Present the options as a short comparison, with what was measured, what stays
`unverified`, and what is left for the plan. Then name the next command from the `Next:`
line of the state output: there the developer picks the approach, confirms the premises
and approves the plan, all in one place. So this phase ends on that command and asks for
no choice and no approval of its own. The plan builds on this conversation, so it runs
in this session; `/clear` first only when the session has grown long.
