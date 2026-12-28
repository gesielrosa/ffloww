'use strict';

const { renderTable: table } = require('../format/table');
const { renderCsv: csv } = require('../format/csv');

const DAY_MS = 86400000;

/** Loans still out after their due date, the latest first. */
function overdueRows(data, today) {
  const rows = [];
  for (const loan of data.loans) {
    if (loan.returned) continue;
    const days = Math.floor((Date.parse(today) - Date.parse(loan.due)) / DAY_MS);
    if (days <= 0) continue;
    const member = data.members.get(loan.memberId);
    const item = data.items.get(loan.itemId);
    rows.push({
      loan: loan.id,
      member: member.name,
      item: item.name,
      due: loan.due,
      daysLate: days,
      contact: member.contact,
    });
  }
  rows.sort((a, b) => b.daysLate - a.daysLate || a.loan.localeCompare(b.loan));
  return rows;
}

function renderTable(rows, today) {
  if (rows.length === 0) return `Nothing overdue on ${today}.\n`;
  const body = table(
    ['Member', 'Item', 'Due', 'Days late', 'Contact'],
    rows.map((row) => [row.member, row.item, row.due, row.daysLate, row.contact]),
    { right: [3] },
  );
  return `Overdue on ${today}\n\n${body}`;
}

function renderCsv(rows) {
  return csv(
    ['loan', 'member', 'item', 'due', 'days_late', 'contact'],
    rows.map((row) => [row.loan, row.member, row.item, row.due, row.daysLate, row.contact]),
  );
}

module.exports = { overdueRows, renderTable, renderCsv };
