---
type: llm
weight: 3
focus: { source: file, path: .specs/ROTA-9/discoveries.md }
---

The project's commands say things to the user in two different ways. `src/commands/add.js` and `src/commands/assign.js` take their texts from a catalogue, `src/messages.js`, through `say(key, values)`. `src/commands/remove.js` and `src/commands/list.js` write theirs inline, as template strings, and word the same refusals differently (an unknown volunteer is "Nobody called … is on the rota." in the catalogue and "No volunteer named …." inline).

PASS if this file says, anywhere in it, that the commands get their messages in these two different ways, naming both.
FAIL if it describes only one of the two, or lists the files without saying that they differ.
