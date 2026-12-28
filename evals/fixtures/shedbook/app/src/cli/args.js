'use strict';

/** A command line we cannot run as typed. The command line answers with the usage. */
class UsageError extends Error {
  constructor(message) {
    super(message);
    this.name = 'UsageError';
  }
}

/** Splits the arguments into words and options: `--name value` or `--name=value`. */
function parseArgs(argv) {
  const words = [];
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (!arg.startsWith('--')) {
      words.push(arg);
      continue;
    }
    const equals = arg.indexOf('=');
    if (equals !== -1) {
      options[arg.slice(2, equals)] = arg.slice(equals + 1);
      continue;
    }
    index += 1;
    if (index >= argv.length) throw new UsageError(`${arg} needs a value`);
    options[arg.slice(2)] = argv[index];
  }
  return { words, options };
}

module.exports = { UsageError, parseArgs };
