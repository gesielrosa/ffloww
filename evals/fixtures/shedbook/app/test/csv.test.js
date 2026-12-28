'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { renderCsv } = require('../src/format/csv');

test('writes a header line and one line per row', () => {
  const text = renderCsv(['tool', 'days'], [['Mallet', 2], ['Jigsaw', 12]]);
  assert.equal(text, 'tool,days\nMallet,2\nJigsaw,12\n');
});

test('quotes a cell that holds a comma, a quote or a line break', () => {
  const text = renderCsv(['tool'], [['Bar clamps, set of 4'], ['6" vice'], ['two\nlines']]);
  assert.equal(text, 'tool\n"Bar clamps, set of 4"\n"6"" vice"\n"two\nlines"\n');
});

test('an empty list is just the header line', () => {
  assert.equal(renderCsv(['tool', 'days'], []), 'tool,days\n');
});
