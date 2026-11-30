const BOM = '\uFEFF'; // lets Excel read accents and symbols correctly

const cell = (value) => {
  if (value === null || value === undefined) return '';
  let text = String(value);

  // CSV injection guard: a text cell starting with = + - @ can run as a formula in Excel
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;

  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export const toCsv = (columns, rows) =>
  BOM +
  [
    columns.map((c) => cell(c.label)).join(','),
    ...rows.map((row) => columns.map((c) => cell(row[c.key])).join(',')),
  ].join('\r\n');
