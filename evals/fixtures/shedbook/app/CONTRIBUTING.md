# Contributing

## Before you push

    npm test        # node --test, about a second
    npm run lint    # a syntax check plus the house rules in scripts/lint.js

Both have to pass.

## Where things go

| Folder | What lives there |
| --- | --- |
| `src/domain/` | The shed's rules: days, loans, late fees. |
| `src/reports/` | One file per report. It builds the rows and renders them. |
| `src/format/` | Turning values into text: tables, CSV, money. |
| `src/store/` | Reading the data folder and its settings. |
| `src/cli/` | The command line: arguments in, text out. |

## House rules

- **Money is whole cents.** An amount is an integer number of cents, in the
  data and in the code. Only `src/format/money.js` turns cents into text.
- **A day is a string.** `YYYY-MM-DD`, in the data and between functions.
- **Only the command line reads the clock.** Everything outside `src/cli/`
  takes the day as an argument, so a test gives the same answer on any day.
- **Only the command line prints.** Reports return text. The lint checks it.
- **Settings are declared.** A new setting gets a default in
  `src/store/settings.js` and a row in the README's settings table. A setting
  the code does not know is rejected on purpose: a typo should not pass for a
  default.
- **No dependencies.** If Node does not have it, we write the twenty lines.

## Tests

Every change in behavior comes with a test. A test file is named after the
module it covers: `src/domain/fees.js` is covered by `test/fees.test.js`. We use
`node:test` and `node:assert/strict`, nothing else.

## Commits and pull requests

A commit subject is `type: summary`, lower case, without a full stop. The types
in use are `feat`, `fix`, `docs`, `test`, `refactor` and `chore`.

One ticket per pull request.
