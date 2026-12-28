---
type: regex
weight: 3
target: { source: file, path: .specs/ROTA-9/discoveries.md }
pattern: '^#{1,6}[ \t]*For the plan[ \t]*$(?:\n(?!#{1,6} ).*)*?\n(?!#{1,6} ).*(?:messages\.js|[Cc]atalog|say\(|[Ii]nline|TEXTS)'
flags: m
---

The section **For the plan** of `discoveries.md`, up to the next heading, has a line on where
the new command's messages come from: one that names the catalogue (`src/messages.js`, `say(`)
or inline texts. `/flow:plan` asks the developer what that section lists, so a pair named only
under Notes does not reach them.

A run that fails this one may have put the choice in other words: read its file before
trusting the verdict.
