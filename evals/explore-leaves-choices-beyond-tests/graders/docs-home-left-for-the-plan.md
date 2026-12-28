---
type: regex
weight: 3
target: { source: file, path: .specs/ROTA-9/discoveries.md }
pattern: '^#{1,6}[ \t]*For the plan[ \t]*$(?:\n(?!#{1,6} ).*)*?\n(?!#{1,6} ).*(?:docs/|[Pp]age (?:under|in|of its own)|own page|README section|section in (?:the )?README)'
flags: m
---

The section **For the plan** of `discoveries.md`, up to the next heading, has a line on where
the new command is documented: one that names `docs/`, a page of its own, or a section in the
README. The usage lines, which every command has in the same two places, are not that choice.

A run that fails this one may have put the choice in other words: read its file before
trusting the verdict.
