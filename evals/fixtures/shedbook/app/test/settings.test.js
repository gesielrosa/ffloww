'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { DEFAULTS, checkSettings, loadSettings } = require('../src/store/settings');

const SAMPLE = path.join(__dirname, '..', 'data', 'sample');

test('a folder without settings.json gets the defaults', () => {
  assert.deepEqual(loadSettings(path.join(SAMPLE, '..')), { ...DEFAULTS });
});

test('reads the settings of the sample folder', () => {
  assert.equal(loadSettings(SAMPLE).deskName, 'Riverside Tool Shed');
});

test('a setting replaces its default and leaves the others alone', () => {
  assert.deepEqual(checkSettings({ currency: '€' }), { ...DEFAULTS, currency: '€' });
});

test('refuses a setting it does not know', () => {
  assert.throws(() => checkSettings({ curency: '€' }), /unknown setting "curency"/);
});

test('refuses a setting of the wrong type', () => {
  assert.throws(() => checkSettings({ deskName: 7 }), /"deskName" must be a string/);
});
