'use strict';

/** Cents as text: 1050 is "10.50", or "$10.50" with a currency symbol. */
function formatMoney(cents, { currency = '' } = {}) {
  if (!Number.isInteger(cents)) throw new TypeError(`an amount is whole cents, got ${cents}`);
  const sign = cents < 0 ? '-' : '';
  const amount = Math.abs(cents);
  const whole = Math.floor(amount / 100);
  return `${sign}${currency}${whole}.${String(amount % 100).padStart(2, '0')}`;
}

module.exports = { formatMoney };
