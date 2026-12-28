'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isDay, daysBetween } = require('../src/domain/dates');

test('knows a day when it sees one', () => {
  assert.equal(isDay('2026-11-16'), true);
  assert.equal(isDay('16/11/2026'), false);
  assert.equal(isDay('2026-11-16T10:00'), false);
  assert.equal(isDay(20261116), false);
});

test('a day has to exist in the calendar', () => {
  assert.equal(isDay('2026-02-30'), false);
  assert.equal(isDay('2026-13-01'), false);
  assert.equal(isDay('2026-02-29'), false);
  assert.equal(isDay('2028-02-29'), true);
});

test('counts the whole days from one day to another', () => {
  assert.equal(daysBetween('2026-11-09', '2026-11-16'), 7);
  assert.equal(daysBetween('2026-11-16', '2026-11-09'), -7);
  assert.equal(daysBetween('2026-11-16', '2026-11-16'), 0);
  assert.equal(daysBetween('2026-12-31', '2027-01-01'), 1);
});

test('a clock change in between does not lose a day', () => {
  assert.equal(daysBetween('2026-10-24', '2026-10-26'), 2);
  assert.equal(daysBetween('2026-03-28', '2026-03-30'), 2);
});

test('refuses to count with something that is not a day', () => {
  assert.throws(() => daysBetween('yesterday', '2026-11-16'), RangeError);
  assert.throws(() => daysBetween('2026-02-30', '2026-11-16'), RangeError);
});
