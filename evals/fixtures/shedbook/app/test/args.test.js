'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { UsageError, parseArgs } = require('../src/cli/args');

test('separates the words from the options', () => {
  assert.deepEqual(parseArgs(['report', 'overdue', '--format', 'csv']), {
    words: ['report', 'overdue'],
    options: { format: 'csv' },
  });
});

test('takes --name=value as well', () => {
  assert.deepEqual(parseArgs(['--today=2026-11-16', 'report']), {
    words: ['report'],
    options: { today: '2026-11-16' },
  });
});

test('an option without its value cannot be run', () => {
  assert.throws(() => parseArgs(['report', 'overdue', '--format']), UsageError);
});
