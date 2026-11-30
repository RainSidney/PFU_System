import { db } from '../config/db.js';
import { CATEGORY_NAME_COL } from '../config/schema.js';

const col = `\`${CATEGORY_NAME_COL}\``;

// Creates a category. If one with the same name already exists (any capitalization),
// that one is returned instead, so the dropdown never ends up with duplicates.
export const createCategory = async (req, res) => {
  try {
    const name = req.body.name.replace(/\s+/g, ' ');

    const [existing] = await db.query(`SELECT id, ${col} AS name FROM categories WHERE LOWER(${col}) = LOWER(?)`, [name]);
    if (existing[0]) {
      return res.status(200).json({
        id: existing[0].id,
        name: existing[0].name,
        category_name: existing[0].name,
        existing: true,
      });
    }

    const [result] = await db.query(`INSERT INTO categories (${col}) VALUES (?)`, [name]);
    res.status(201).json({ id: result.insertId, name, category_name: name, existing: false });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};
