'use strict';

const { daysLate } = require('../domain/loans');
const { lateFee } = require('../domain/fees');
const { renderTable: table } = require('../format/table');
const { renderCsv: csv } = require('../format/csv');
const { formatMoney } = require('../format/money');

/** One day at the desk: what came back and what it cost, and what went out. */
function dailySheet(data, day) {
  const returned = [];
  const lent = [];
  for (const loan of data.loans) {
    const member = data.members.get(loan.memberId);
    const item = data.items.get(loan.itemId);
    if (loan.returned === day) {
      returned.push({
        loan: loan.id,
        member: member.name,
        item: item.name,
        daysLate: daysLate(loan, day),
        feeCents: lateFee(loan, item, day),
      });
    }
    if (loan.out === day) {
      lent.push({ loan: loan.id, member: member.name, item: item.name, due: loan.due });
    }
  }
  const byLoan = (a, b) => a.loan.localeCompare(b.loan);
  returned.sort(byLoan);
  lent.sort(byLoan);
  const collectedCents = returned.reduce((sum, row) => sum + row.feeCents, 0);
  return { day, returned, lent, collectedCents };
}

function renderTable(sheet, settings) {
  const money = (cents) => formatMoney(cents, { currency: settings.currency });
  const returned = sheet.returned.length === 0 ? 'Nothing came back.\n' : table(
    ['Member', 'Item', 'Days late', 'Fee'],
    sheet.returned.map((row) => [row.member, row.item, row.daysLate, money(row.feeCents)]),
    { right: [2, 3] },
  );
  const lent = sheet.lent.length === 0 ? 'Nothing went out.\n' : table(
    ['Member', 'Item', 'Due'],
    sheet.lent.map((row) => [row.member, row.item, row.due]),
  );
  return [
    `${settings.deskName}: daily sheet for ${sheet.day}`,
    '',
    'Returned',
    returned,
    'Lent out',
    lent,
    `Fees collected: ${money(sheet.collectedCents)}`,
    '',
  ].join('\n');
}

/** The returns of the day, one line each. Amounts carry no currency symbol. */
function renderCsv(sheet) {
  return csv(
    ['loan', 'member', 'item', 'days_late', 'fee'],
    sheet.returned.map((row) => [row.loan, row.member, row.item, row.daysLate, formatMoney(row.feeCents)]),
  );
}

module.exports = { dailySheet, renderTable, renderCsv };
