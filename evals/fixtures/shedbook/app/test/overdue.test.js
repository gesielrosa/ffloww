'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildData } = require('../src/store/data');
const { overdueRows, renderTable, renderCsv } = require('../src/reports/overdue');

const TODAY = '2026-11-16';

const data = buildData(
  [
    { id: 'M-1', name: 'Ann Vil', contact: 'ann.vil@example.invalid' },
    { id: 'M-2', name: 'Al Lenkey', contact: 'al.lenkey@example.invalid' },
  ],
  [
    { id: 'T-1', name: 'Wheelbarrow', category: 'large' },
    { id: 'T-2', name: 'Mallet', category: 'hand' },
    { id: 'T-3', name: 'Jigsaw', category: 'power' },
    { id: 'T-4', name: 'Trowel', category: 'hand' },
  ],
  [
    { id: 'L-1', memberId: 'M-1', itemId: 'T-2', out: '2026-11-07', due: '2026-11-14', returned: null },
    { id: 'L-2', memberId: 'M-2', itemId: 'T-1', out: '2026-10-31', due: '2026-11-07', returned: null },
    { id: 'L-3', memberId: 'M-2', itemId: 'T-3', out: '2026-11-09', due: '2026-11-16', returned: null },
    { id: 'L-4', memberId: 'M-1', itemId: 'T-3', out: '2026-10-26', due: '2026-11-02', returned: '2026-11-08' },
    { id: 'L-5', memberId: 'M-1', itemId: 'T-4', out: '2026-11-12', due: '2026-11-19', returned: null },
  ],
);

test('lists what is still out after its due date, the latest first', () => {
  const rows = overdueRows(data, TODAY);
  assert.deepEqual(rows.map((row) => [row.loan, row.daysLate]), [['L-2', 9], ['L-1', 2]]);
});

test('a loan due today is not overdue yet', () => {
  assert.ok(!overdueRows(data, TODAY).some((row) => row.loan === 'L-3'));
  assert.ok(overdueRows(data, '2026-11-17').some((row) => row.loan === 'L-3'));
});

test('a row carries the member, the item and the contact', () => {
  assert.deepEqual(overdueRows(data, TODAY)[0], {
    loan: 'L-2',
    member: 'Al Lenkey',
    item: 'Wheelbarrow',
    due: '2026-11-07',
    daysLate: 9,
    contact: 'al.lenkey@example.invalid',
  });
});

test('the table has a title and one line per loan', () => {
  const lines = renderTable(overdueRows(data, TODAY), TODAY).split('\n');
  assert.equal(lines[0], 'Overdue on 2026-11-16');
  assert.equal(lines[1], '');
  assert.match(lines[2], /^Member\s+Item\s+Due\s+Days late\s+Contact$/);
  assert.match(lines[3], /^Al Lenkey\s+Wheelbarrow\s+2026-11-07\s+9\s+al\.lenkey@example\.invalid$/);
  assert.match(lines[4], /^Ann Vil\s+Mallet\s+2026-11-14\s+2\s+ann\.vil@example\.invalid$/);
});

test('the table says so when nothing is overdue', () => {
  assert.equal(renderTable([], TODAY), 'Nothing overdue on 2026-11-16.\n');
});

test('the csv has a header line and starts each row with the loan id', () => {
  assert.equal(renderCsv(overdueRows(data, TODAY)), [
    'loan,member,item,due,days_late,contact',
    'L-2,Al Lenkey,Wheelbarrow,2026-11-07,9,al.lenkey@example.invalid',
    'L-1,Ann Vil,Mallet,2026-11-14,2,ann.vil@example.invalid',
    '',
  ].join('\n'));
});
