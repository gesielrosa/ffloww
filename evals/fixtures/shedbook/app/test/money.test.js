'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { formatMoney } = require('../src/format/money');

test('writes cents with two decimals', () => {
  assert.equal(formatMoney(1050), '10.50');
  assert.equal(formatMoney(5), '0.05');
  assert.equal(formatMoney(0), '0.00');
  assert.equal(formatMoney(200000), '2000.00');
});

test('puts the currency symbol in front when it is given one', () => {
  assert.equal(formatMoney(1050, { currency: '$' }), '$10.50');
  assert.equal(formatMoney(-25, { currency: '$' }), '-$0.25');
});

test('refuses an amount that is not whole cents', () => {
  assert.throws(() => formatMoney(10.5), TypeError);
  assert.throws(() => formatMoney('1050'), TypeError);
});
