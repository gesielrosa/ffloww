# Project profile

> What the flow has learned about this project and every ticket needs: where its tickets
> live, how proofs run here, how work is committed and how it ships. `/flow:understand`
> adds the tracker and `/flow:plan` what its baseline shows, `/flow:retro` proposes
> changes to it, and you edit it freely. The lines written as "- Name: value" are the
> settings the flow reads.

## Tickets and designs

<!-- The systems they live in, whatever each developer reads them with. The flow writes the
     tracker after the first ticket it reads, and the design tool after the first design. -->

- Tracker: <!-- the system and its project, e.g. "Azure DevOps, dev.azure.com/acme/Invoices" or "this repository's GitHub issues" -->
- Ticket reference: <!-- how a commit or a PR names its ticket so the tracker links it, e.g. "AB#1234", "Fixes #42" or "PAY-42" -->
- Designs: <!-- the design tool and its file or project, when there is one, e.g. "Figma, the Checkout file" -->

## Proof commands

<!-- One line per command the flow uses as proof here: what it proves, the exact command
     with the flags that make its output valid evidence, how long it takes, and what to
     know before running it. For example:
       unit tests, one file: `npx jest <path> --verbose` (about 20 s)
       the whole suite: `npm test` (about 12 min; once per ticket, at verify) -->

- Fast ends at: <!-- the longest a proof may take and still run in every step, e.g. 60 s; a slower one runs once per ticket -->

## Plans

- Plan review: <!-- on | off: whether a fresh agent reads a ticket's plan before you approve it (about two minutes, once per ticket). Empty: on the full route, off on the short one -->

## Commits

- Policy: per-step <!-- per-step | at-end: how a new ticket is committed -->
- Messages: <!-- the convention commit drafts follow, e.g. "feat(scope): summary (AB-1234)" -->

## Pull requests

- Base branch: <!-- the branch tickets merge into, as the remote names it, e.g. origin/main -->
- Format: <!-- the template a PR draft fills (a path), or the shape you want: sections, length, where the proof goes. Empty: the flow's own draft -->

## Notes

<!-- Anything else every ticket should know about working here with the flow. -->
