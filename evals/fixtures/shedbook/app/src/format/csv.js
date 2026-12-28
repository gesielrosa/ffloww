'use strict';

function cell(value) {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** A header line and one line per row. A cell is quoted only when it has to be. */
function renderCsv(headers, rows) {
  const lines = [headers, ...rows].map((row) => row.map(cell).join(','));
  return `${lines.join('\n')}\n`;
}

module.exports = { renderCsv };
