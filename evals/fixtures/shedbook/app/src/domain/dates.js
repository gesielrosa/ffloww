'use strict';

const DAY_MS = 24 * 60 * 60 * 1000;
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** True for a day written YYYY-MM-DD that exists in the calendar. */
function isDay(text) {
  if (typeof text !== 'string' || !DAY_PATTERN.test(text)) return false;
  const time = Date.parse(`${text}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === text;
}

function toTime(day) {
  if (!isDay(day)) throw new RangeError(`not a day: ${day}`);
  return Date.parse(`${day}T00:00:00Z`);
}

/** Whole days from one day to another; negative when `to` is the earlier one. */
function daysBetween(from, to) {
  return Math.round((toTime(to) - toTime(from)) / DAY_MS);
}

module.exports = { isDay, daysBetween };
