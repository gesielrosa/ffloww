'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isOpen, openLoans, daysLate } = require('../src/domain/loans');

const loan = (fields) => ({
  id: 'L-1',
  memberId: 'M-1',
  itemId: 'T-1',
  out: '2026-11-02',
  due: '2026-11-09',
  returned: null,
  ...fields,
});

test('a loan that is out counts its days late up to the day asked about', () => {
  assert.equal(daysLate(loan(), '2026-11-12'), 3);
});

test('a loan that came back counts up to the day it came back', () => {
  assert.equal(daysLate(loan({ returned: '2026-11-10' }), '2026-11-16'), 1);
});

test('early or on the day is zero days late, never less', () => {
  assert.equal(daysLate(loan(), '2026-11-09'), 0);
  assert.equal(daysLate(loan(), '2026-11-05'), 0);
  assert.equal(daysLate(loan({ returned: '2026-11-07' }), '2026-11-16'), 0);
});

test('the open loans are the ones without a return day', () => {
  const loans = [loan({ id: 'L-1' }), loan({ id: 'L-2', returned: '2026-11-08' })];
  assert.deepEqual(openLoans(loans).map((each) => each.id), ['L-1']);
  assert.equal(isOpen(loans[0]), true);
  assert.equal(isOpen(loans[1]), false);
});
