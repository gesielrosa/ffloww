'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { DAILY_RATE_CENTS, MAX_FEE_CENTS, lateFee } = require('../src/domain/fees');

const hand = { id: 'T-1', name: 'Mallet', category: 'hand' };
const power = { id: 'T-2', name: 'Jigsaw', category: 'power' };
const large = { id: 'T-3', name: 'Wheelbarrow', category: 'large' };

const loan = (due, returned = null) => ({
  id: 'L-1',
  memberId: 'M-1',
  itemId: 'T-1',
  out: '2026-11-01',
  due,
  returned,
});

test('a day late costs the daily rate of the category', () => {
  assert.equal(lateFee(loan('2026-11-09'), hand, '2026-11-10'), 25);
  assert.equal(lateFee(loan('2026-11-09'), power, '2026-11-10'), 50);
  assert.equal(lateFee(loan('2026-11-09'), large, '2026-11-10'), 200);
});

test('every day late costs the same again', () => {
  assert.equal(lateFee(loan('2026-11-09'), power, '2026-11-13'), 200);
  assert.equal(lateFee(loan('2026-11-09'), hand, '2026-11-15'), 150);
});

test('nothing is charged up to the due date', () => {
  assert.equal(lateFee(loan('2026-11-09'), power, '2026-11-09'), 0);
  assert.equal(lateFee(loan('2026-11-09'), power, '2026-11-03'), 0);
});

test('a loan that came back is charged up to that day', () => {
  assert.equal(lateFee(loan('2026-11-09', '2026-11-10'), hand, '2026-11-16'), 25);
  assert.equal(lateFee(loan('2026-11-09', '2026-11-09'), large, '2026-11-16'), 0);
});

test('no loan costs more than the cap', () => {
  assert.equal(MAX_FEE_CENTS, 2000);
  assert.equal(lateFee(loan('2026-10-05'), large, '2026-11-16'), MAX_FEE_CENTS);
  assert.equal(lateFee(loan('2026-11-06'), large, '2026-11-16'), MAX_FEE_CENTS);
});

test('a category without a rate is refused', () => {
  assert.throws(() => lateFee(loan('2026-11-09'), { ...hand, category: 'garden' }, '2026-11-16'), RangeError);
});

test('the rates are whole cents', () => {
  for (const rate of Object.values(DAILY_RATE_CENTS)) assert.ok(Number.isInteger(rate));
});
