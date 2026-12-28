'use strict';

const path = require('node:path');
const { UsageError, parseArgs } = require('./args');
const { DataError, loadData } = require('../store/data');
const { loadSettings } = require('../store/settings');
const { isDay } = require('../domain/dates');
const { daysLate, openLoans } = require('../domain/loans');
const { renderTable } = require('../format/table');
const overdue = require('../reports/overdue');
const daily = require('../reports/daily');

const USAGE = `Usage:
  shedbook report overdue [--format table|csv] [--today YYYY-MM-DD] [--data DIR]
  shedbook report daily   [--format table|csv] [--today YYYY-MM-DD] [--data DIR]
  shedbook loans --member ID [--today YYYY-MM-DD] [--data DIR]
  shedbook help
`;

/** Today's date where the desk is. The one place that reads the clock. */
function systemToday() {
  const now = new Date();
  const two = (number) => String(number).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

function report(name, { data, settings, today, format }, io) {
  if (name === 'overdue') {
    const rows = overdue.overdueRows(data, today);
    io.out(format === 'csv' ? overdue.renderCsv(rows) : overdue.renderTable(rows, today));
    return 0;
  }
  if (name === 'daily') {
    const sheet = daily.dailySheet(data, today);
    io.out(format === 'csv' ? daily.renderCsv(sheet) : daily.renderTable(sheet, settings));
    return 0;
  }
  throw new UsageError(name ? `unknown report "${name}"` : 'which report? overdue or daily');
}

function loans(memberId, { data, today }, io) {
  if (!memberId) throw new UsageError('loans takes --member ID');
  const member = data.members.get(memberId);
  if (!member) throw new DataError(`no member ${memberId}`);
  const rows = openLoans(data.loans)
    .filter((loan) => loan.memberId === memberId)
    .map((loan) => {
      const late = daysLate(loan, today);
      const status = late === 0 ? 'on loan' : `${late} day${late === 1 ? '' : 's'} late`;
      return [loan.id, data.items.get(loan.itemId).name, loan.due, status];
    });
  io.out(`${member.name} (${member.id})\n`);
  io.out(rows.length === 0 ? 'Nothing on loan.\n' : renderTable(['Loan', 'Item', 'Due', 'Status'], rows));
  return 0;
}

function run(argv, io) {
  const { words, options } = parseArgs(argv);
  const [command, ...rest] = words;
  if (!command || command === 'help') {
    io.out(USAGE);
    return 0;
  }

  const today = options.today || systemToday();
  if (!isDay(today)) throw new UsageError(`--today takes a day like 2026-11-16, not "${today}"`);
  const format = options.format || 'table';
  if (format !== 'table' && format !== 'csv') throw new UsageError(`unknown format "${format}"`);
  const dataDir = path.resolve(options.data || process.env.SHEDBOOK_DATA || 'data');

  if (command === 'report') {
    const settings = loadSettings(dataDir);
    const data = loadData(dataDir);
    return report(rest[0], { data, settings, today, format }, io);
  }
  if (command === 'loans') {
    return loans(options.member, { data: loadData(dataDir), today }, io);
  }
  throw new UsageError(`unknown command "${command}"`);
}

/** Runs one command line and returns its exit code. `io.out` and `io.err` take text. */
function main(argv, io) {
  try {
    return run(argv, io);
  } catch (error) {
    if (error instanceof UsageError) {
      io.err(`shedbook: ${error.message}\n\n${USAGE}`);
      return 2;
    }
    if (error instanceof DataError) {
      io.err(`shedbook: ${error.message}\n`);
      return 1;
    }
    throw error;
  }
}

module.exports = { main };
