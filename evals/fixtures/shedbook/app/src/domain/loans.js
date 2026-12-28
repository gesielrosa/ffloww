'use strict';

const { daysBetween } = require('./dates');

function isOpen(loan) {
  return !loan.returned;
}

function openLoans(loans) {
  return loans.filter(isOpen);
}

/**
 * Days past the due date: up to the day the loan came back, or up to `asOf`
 * while it is still out. Never negative.
 */
function daysLate(loan, asOf) {
  const end = loan.returned || asOf;
  return Math.max(0, daysBetween(loan.due, end));
}

module.exports = { isOpen, openLoans, daysLate };
