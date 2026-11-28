import { db } from '../config/db.js';

// Order count and total spent are calculated, never stored.
// Cancelled orders are not counted as spending.
export const listCustomers = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT c.*,
              COUNT(o.id) AS order_count,
              COALESCE(SUM(CASE WHEN o.status <> 'cancelled' THEN o.total_amount END), 0) AS total_spent
       FROM customers c
       LEFT JOIN orders o ON o.customers_id = c.id
       GROUP BY c.id
       ORDER BY c.created_at DESC`
    );
    res.json(rows.map(({ password_hash, ...safe }) => safe));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};
