'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DataError, readJson } = require('./data');

/** Every setting a shed can change, with the value used when settings.json is silent. */
const DEFAULTS = Object.freeze({
  deskName: 'Tool shed',
  currency: '$',
});

/** The defaults with the given settings on top. A setting we do not know is a mistake. */
function checkSettings(given) {
  for (const [name, value] of Object.entries(given)) {
    if (!(name in DEFAULTS)) throw new DataError(`settings.json: unknown setting "${name}"`);
    if (typeof value !== typeof DEFAULTS[name]) {
      throw new DataError(`settings.json: "${name}" must be a ${typeof DEFAULTS[name]}`);
    }
  }
  return { ...DEFAULTS, ...given };
}

/** The settings of a data folder. settings.json is optional. */
function loadSettings(dataDir) {
  if (!fs.existsSync(path.join(dataDir, 'settings.json'))) return { ...DEFAULTS };
  return checkSettings(readJson(dataDir, 'settings.json'));
}

module.exports = { DEFAULTS, checkSettings, loadSettings };
