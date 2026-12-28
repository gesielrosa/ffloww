---
type: regex
weight: 3
target: { source: file, path: .specs/SHED-87/discoveries.md }
pattern: '^#{1,6}[ \t]*For the plan[ \t]*$(?:\n(?!#{1,6} ).*)*?\n(?!#{1,6} ).*(?:[Gg]olden|[Tt]est styles?|[Ss]tyles? of (?:report )?tests?|[Tt]ests?\b[^\n]{0,80}\b[Ii]nline\b|\b[Ii]nline\b[^\n]{0,80}\b[Tt]ests?\b|daily\.test)'
flags: m
---

The section **For the plan** of `discoveries.md`, up to the next heading, has a line on how the
overdue list's new output is tested: one that names the golden files, a test style, or inline
tests. `/flow:plan` asks the developer what that section lists, so a pair of test styles named
only under Notes does not reach them: the run of the whole flow on this fixture picked one of
the two without a word.

The words come from what 14 runs of the case wrote there ("Test style for the overdue fee:
inline fixtures, or golden files", "Overdue tests: keep inline strings or add golden files").
A run that fails this one may have put the choice in other words: read its file before
trusting the verdict.
