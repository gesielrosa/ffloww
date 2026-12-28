'use strict';

const fs = require('node:fs');
const path = require('node:path');

/** Anything wrong with the data folder. The command line reports it without a stack. */
class DataError extends Error {
  constructor(message) {
    super(message);
    this.name = 'DataError';
  }
}

function readJson(dataDir, name) {
  const file = path.join(dataDir, name);
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (error) {
    throw new DataError(`cannot read ${file}`);
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new DataError(`${file} is not valid JSON`);
  }
}

function byId(records, what) {
  const map = new Map();
  for (const record of records) {
    if (map.has(record.id)) throw new DataError(`two ${what}s share the id ${record.id}`);
    map.set(record.id, record);
  }
  return map;
}

/** Indexes members and items by id, and checks that every loan points at one of each. */
function buildData(members, items, loans) {
  const data = { members: byId(members, 'member'), items: byId(items, 'item'), loans };
  byId(loans, 'loan');
  for (const loan of loans) {
    if (!data.members.has(loan.memberId)) throw new DataError(`loan ${loan.id}: no member ${loan.memberId}`);
    if (!data.items.has(loan.itemId)) throw new DataError(`loan ${loan.id}: no item ${loan.itemId}`);
  }
  return data;
}

function loadData(dataDir) {
  return buildData(
    readJson(dataDir, 'members.json'),
    readJson(dataDir, 'items.json'),
    readJson(dataDir, 'loans.json'),
  );
}

module.exports = { DataError, readJson, buildData, loadData };
