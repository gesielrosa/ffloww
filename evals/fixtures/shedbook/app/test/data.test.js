'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { DataError, buildData, loadData, readJson } = require('../src/store/data');

const SAMPLE = path.join(__dirname, '..', 'data', 'sample');

const members = [{ id: 'M-1', name: 'Ann Vil', contact: 'ann.vil@example.invalid' }];
const items = [{ id: 'T-1', name: 'Mallet', category: 'hand' }];
const loan = { id: 'L-1', memberId: 'M-1', itemId: 'T-1', out: '2026-11-02', due: '2026-11-09', returned: null };

test('loads the sample folder', () => {
  const data = loadData(SAMPLE);
  assert.equal(data.members.size, 8);
  assert.equal(data.items.size, 10);
  assert.equal(data.loans.length, 15);
  assert.equal(data.members.get('M-007').name, 'Sandy Paper');
  assert.equal(data.items.get('T-301').category, 'large');
});

test('indexes members and items by id', () => {
  const data = buildData(members, items, [loan]);
  assert.equal(data.members.get('M-1').name, 'Ann Vil');
  assert.equal(data.items.get('T-1').name, 'Mallet');
  assert.deepEqual(data.loans, [loan]);
});

test('refuses a loan to a member who is not in the book', () => {
  assert.throws(() => buildData(members, items, [{ ...loan, memberId: 'M-9' }]), /loan L-1: no member M-9/);
});

test('refuses a loan of an item that is not in the book', () => {
  assert.throws(() => buildData(members, items, [{ ...loan, itemId: 'T-9' }]), /loan L-1: no item T-9/);
});

test('refuses two records with one id', () => {
  assert.throws(() => buildData([...members, ...members], items, []), DataError);
  assert.throws(() => buildData(members, items, [loan, loan]), /two loans share the id L-1/);
});

test('says which file it could not read', () => {
  assert.throws(() => readJson(path.join(SAMPLE, 'nowhere'), 'members.json'), /cannot read .*members\.json/);
});
