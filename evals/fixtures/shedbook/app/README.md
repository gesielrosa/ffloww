# shedbook

The lending book of a community tool shed.

There is no server and no database. The desk's data is a folder of JSON files,
and `shedbook` reads it to print the lists the volunteers work from.

## Requirements

Node 18 or later. No dependencies, nothing to install.

## Usage

    node bin/shedbook.js report overdue [--format table|csv]
    node bin/shedbook.js report daily   [--format table|csv]
    node bin/shedbook.js loans --member M-007

| Option | Meaning |
| --- | --- |
| `--data DIR` | The data folder. Default: `$SHEDBOOK_DATA`, else `./data`. |
| `--today YYYY-MM-DD` | Run as of that day. Default: today's date. |
| `--format table\|csv` | For the reports. `csv` opens in a spreadsheet. Default: `table`. |

### Try it

`data/sample` holds the book as it stood on Monday 16 November 2026, with the
names changed:

    node bin/shedbook.js report overdue --data data/sample --today 2026-11-16
    node bin/shedbook.js report daily --data data/sample --today 2026-11-16
    node bin/shedbook.js loans --member M-007 --data data/sample --today 2026-11-16

## What it prints

- `report overdue`: every loan still out after its due date, the latest first,
  with the member's contact.
- `report daily`: the day's sheet. What came back, with the late fee taken for
  each return; what went out; the fees collected.
- `loans`: what one member has out, and how late each loan is.

## Late fees

A late loan costs a daily rate set by the item's category, up to a cap per loan.

| Category | Per day late |
| --- | --- |
| `hand` | 0.25 |
| `power` | 0.50 |
| `large` | 2.00 |

The cap is 20.00 per loan. Rates and cap live in `src/domain/fees.js`.

## The data folder

| File | Holds |
| --- | --- |
| `members.json` | `id`, `name`, `contact` |
| `items.json` | `id`, `name`, `category` (`hand`, `power` or `large`) |
| `loans.json` | `id`, `memberId`, `itemId`, `out`, `due`, `returned` (`null` while it is out) |
| `settings.json` | Optional. See below. |

Days are written `YYYY-MM-DD`.

### Settings

| Setting | Default | Meaning |
| --- | --- | --- |
| `deskName` | `"Tool shed"` | Printed at the top of the daily sheet. |
| `currency` | `"$"` | The symbol in front of amounts in tables. Amounts in CSV carry no symbol. |

## Development

    npm test
    npm run lint

See [CONTRIBUTING.md](CONTRIBUTING.md) for where things go and the house rules.
