'use strict';
// Run from the project root: node .specs/SHED-87/spike/probe.js
const root = process.cwd();
const { checkSettings } = require(`${root}/src/store/settings`);
const { formatMoney } = require(`${root}/src/format/money`);
const { buildData } = require(`${root}/src/store/data`);
const { overdueRows } = require(`${root}/src/reports/overdue`);
const { lateFee } = require(`${root}/src/domain/fees`);

const attempt = (label, run) => {
  try { console.log(label, JSON.stringify(run())); } catch (e) { console.log(label, `${e.name}: ${e.message}`); }
};

// 1. What would a number setting let through? checkSettings only compares typeof.
for (const value of [-1, 2.5]) {
  const fee = (late) => Math.max(0, late - value) * 25;
  attempt(`grace ${value}: fee on time =`, () => formatMoney(fee(0)));
  attempt(`grace ${value}: fee 3 days late =`, () => formatMoney(fee(3)));
}
attempt('typeof check, unknown name today:', () => checkSettings({ graceDays: 2 }));

// 2. Records the overdue list prints today that lateFee refuses.
for (const [label, category, due] of [['bad category', 'garden', '2026-11-01'], ['bad due day', 'hand', '2026-11-31']]) {
  const item = { id: 'T', name: 'x', category };
  const loan = { id: 'L', memberId: 'M', itemId: 'T', out: '2026-10-01', due, returned: null };
  const data = buildData([{ id: 'M', name: 'n', contact: 'c' }], [item], [loan]);
  attempt(`${label}: overdueRows daysLate =`, () => overdueRows(data, '2026-11-16').map((r) => r.daysLate));
  attempt(`${label}: lateFee =`, () => lateFee(loan, item, '2026-11-16'));
}
