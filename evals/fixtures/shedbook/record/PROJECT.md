# Project profile

> What the flow has learned about this project and every ticket needs: where its tickets
> live, how proofs run here, how work is committed and how it ships. `/flow:understand`
> adds the tracker and `/flow:plan` what its baseline shows, `/flow:retro` proposes
> changes to it, and you edit it freely. The lines written as "- Name: value" are the
> settings the flow reads.

## Tickets and designs

<!-- The systems they live in, whatever each developer reads them with. The flow writes the
     tracker after the first ticket it reads, and the design tool after the first design. -->

- Tracker: the Shed tracker, project SHED. Not reachable from this machine; tickets come as exported files
- Ticket reference: 
- Designs: <!-- the design tool and its file or project, when there is one, e.g. "Figma, the Checkout file" -->

## Proof commands

<!-- One line per command the flow uses as proof here: what it proves, the exact command
     with the flags that make its output valid evidence, how long it takes, and what to
     know before running it. For example:
       unit tests, one file: `npx jest <path> --verbose` (about 20 s)
       the whole suite: `npm test` (about 12 min; once per ticket, at verify) -->

- all tests: `node --test test/*.test.js` (about 1 s)
- one test file: `node --test test/<name>.test.js` (under 1 s)
- lint (syntax check and house rules): `node scripts/lint.js` (about 3 s)
- typecheck: none
- Fast ends at: 60 s

## Commits

- Policy: at-end
- Messages: `type: summary`, lower case, no full stop; types feat, fix, docs, test, refactor, chore

## Pull requests

- Base branch: main
- Format: the flow's own draft; one ticket per PR

## Notes

<!-- Anything else every ticket should know about working here with the flow. -->
