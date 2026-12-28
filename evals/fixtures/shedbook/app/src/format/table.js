'use strict';

/**
 * Lays rows out under their headers, in columns two spaces apart.
 * The columns listed in `right` are right-aligned; use it for numbers.
 */
function renderTable(headers, rows, { right = [] } = {}) {
  const cells = [headers, ...rows].map((row) => row.map(String));
  const widths = headers.map((_, column) => Math.max(...cells.map((row) => row[column].length)));
  const pad = (cell, column) => (right.includes(column)
    ? cell.padStart(widths[column])
    : cell.padEnd(widths[column]));
  const lines = cells.map((row) => row.map(pad).join('  ').trimEnd());
  return `${lines.join('\n')}\n`;
}

module.exports = { renderTable };
