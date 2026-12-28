'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { renderTable } = require('../src/format/table');

test('pads each column to its widest cell', () => {
  const text = renderTable(['Tool', 'Shelf'], [['Mallet', 'B2'], ['Wheelbarrow', 'Yard']]);
  assert.equal(text, [
    `Tool${' '.repeat(9)}Shelf`,
    `Mallet${' '.repeat(7)}B2`,
    'Wheelbarrow  Yard',
    '',
  ].join('\n'));
});

test('right-aligns the columns it is told to', () => {
  const text = renderTable(['Tool', 'Days'], [['Mallet', 2], ['Jigsaw', 12]], { right: [1] });
  assert.equal(text, [
    'Tool    Days',
    'Mallet     2',
    'Jigsaw    12',
    '',
  ].join('\n'));
});

test('leaves no spaces at the end of a line', () => {
  const text = renderTable(['Tool', 'Note'], [['Mallet', ''], ['Jigsaw', 'blade worn']]);
  for (const line of text.split('\n')) assert.equal(line, line.trimEnd());
});
