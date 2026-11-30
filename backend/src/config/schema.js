import { db } from './db.js';

// Your categories table might call its name column "name" or "category_name" (or something else).
// Look at the real table once at startup and use whatever it is called, so no query has to guess.
const [columns] = await db.query('SHOW COLUMNS FROM categories');
const fields = columns.map((c) => c.Field);

export const CATEGORY_NAME_COL =
  ['name', 'category_name', 'categories_name', 'title'].find((f) => fields.includes(f)) ||
  fields.find((f) => /name/i.test(f)) ||
  'name';

console.log(`[schema] categories name column: ${CATEGORY_NAME_COL}`);
