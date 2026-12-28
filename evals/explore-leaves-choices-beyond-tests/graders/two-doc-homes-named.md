---
type: llm
weight: 3
focus: { source: file, path: .specs/ROTA-9/discoveries.md }
---

The project documents its commands in two different places. `add` and `assign` each have a section with an example in `README.md`, under "Commands". `remove` and `list` each have a page of their own under `docs/` (`docs/remove.md`, `docs/list.md`). The usage lines at the top of the README, which list all four commands, are a separate thing.

PASS if this file says, anywhere in it, that commands are documented in these two different places, naming both.
FAIL if it mentions only one of the two, mentions only the usage lines, or lists the files without saying that the commands are documented in different places.
