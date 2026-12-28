'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadData } = require('../src/store/data');
const { loadSettings } = require('../src/store/settings');
const { dailySheet, renderTable, renderCsv } = require('../src/reports/daily');

const SAMPLE = path.join(__dirname, '..', 'data', 'sample');
const DAY = '2026-11-16';

const data = loadData(SAMPLE);
const settings = loadSettings(SAMPLE);

function golden(name) {
  return fs.readFileSync(path.join(__dirname, 'golden', name), 'utf8');
}

test('the sheet of the sample day, as a table', () => {
  assert.equal(renderTable(dailySheet(data, DAY), settings), golden('daily.txt'));
});

test('the sheet of the sample day, as csv', () => {
  assert.equal(renderCsv(dailySheet(data, DAY)), golden('daily.csv'));
});

test('adds up the fees of the day', () => {
  assert.equal(dailySheet(data, DAY).collectedCents, 1025);
});

test('a day when nothing moved', () => {
  const sheet = dailySheet(data, '2026-11-01');
  assert.deepEqual(sheet.returned, []);
  assert.deepEqual(sheet.lent, []);
  const text = renderTable(sheet, settings);
  assert.match(text, /^Nothing came back\.$/m);
  assert.match(text, /^Nothing went out\.$/m);
  assert.match(text, /^Fees collected: \$0\.00$/m);
});
