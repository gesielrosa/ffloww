'use strict';

const { daysLate } = require('./loans');

/** The late fee per day, in cents, by item category. */
const DAILY_RATE_CENTS = Object.freeze({
  hand: 25,
  power: 50,
  large: 200,
});

/** No loan costs more than this in late fees, however late it is. */
const MAX_FEE_CENTS = 2000;

/**
 * The late fee of a loan, in cents: as of the day it came back, or as of
 * `asOf` while it is still out.
 */
function lateFee(loan, item, asOf) {
  const rate = DAILY_RATE_CENTS[item.category];
  if (rate === undefined) throw new RangeError(`no late fee for the category "${item.category}"`);
  return Math.min(daysLate(loan, asOf) * rate, MAX_FEE_CENTS);
}

module.exports = { DAILY_RATE_CENTS, MAX_FEE_CENTS, lateFee };
