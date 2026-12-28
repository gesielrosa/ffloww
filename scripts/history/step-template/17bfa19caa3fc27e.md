# Step <n> — <title>

- Status: todo <!-- todo | in-progress | proven | done -->
- Executor: <!-- delegate (subagent on Sonnet) | delegate-light (subagent on Haiku, mechanical steps) | inline (main session); set by /flow:plan -->
- Spec: <!-- what this step delivers; its scope boundary -->

## Changes

<!-- Files/areas to touch, and the existing code to follow (file:line). Keep the step small. -->

## Proof

<!-- The project-defined proof for THIS step, as a numbered list: each item starts with
     its exact command in backticks, and the runner runs it by that number, as written
     here. After the command come its marks: "expect <code>" when it passes on an exit
     code other than 0, and "red first" when it proves new behavior and is fast enough
     to run twice: it then runs before the change too, and has to fail there. Guards
     (lint, typecheck, the existing suite) carry no mark.
       1. `<the tests of what this step changes>` — red first
       2. `<a search that has to find nothing>` — expect 1
       3. `<the linter>` -->

## Evidence

<!-- RAW entries recorded by the proof runner (command + exit code + last lines + log
     under evidence/), or a screenshot path. Numbers, not opinions. The human reviews
     this before the gate. -->

## Gate

<!-- Human decision: approved / changes requested / regress. Who + when. Then each review
     finding that reached the gate, with its outcome: fixed, accepted (why), rejected
     (why), or deferred to step NN (that step's spec carries it). -->
