import { db } from '../config/db.js';

const STATUSES = ['pending', 'confirmed', 'packed', 'shipped', 'completed', 'cancelled'];
const METHODS = ['cod', 'bank_transfer', 'ewallet', 'card'];
const PAYMENT_STATUSES = ['unpaid', 'awaiting_verification', 'paid', 'failed', 'refunded', 'partially_refunded'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const SORTS = {
  newest: 'o.created_at DESC, o.id DESC',
  oldest: 'o.created_at ASC, o.id ASC',
  total_desc: 'o.total_amount DESC, o.id DESC',
  total_asc: 'o.total_amount ASC, o.id DESC',
};

// GET /api/orders/search?q=&status=&method=&payment=&handler=&from=&to=&sort=
// Returns the same kind of array as the old orders list, so the page keeps working.
export const searchOrders = async (req, res) => {
  try {
    const q = req.query;
    const where = ['1 = 1'];
    const params = [];

    const text = String(q.q || '').trim().slice(0, 80);
    if (text) {
      const idGuess = Number(text.replace('#', '')) || 0;
      where.push(
        `(o.order_number LIKE ? OR CONCAT(c.first_name, ' ', c.last_name) LIKE ? OR c.email LIKE ? OR o.id = ?)`
      );
      params.push(`%${text}%`, `%${text}%`, `%${text}%`, idGuess);
    }
    if (STATUSES.includes(q.status)) {
      where.push('o.status = ?');
      params.push(q.status);
    }
    if (METHODS.includes(q.method)) {
      where.push('o.payment_method = ?');
      params.push(q.method);
    }
    if (PAYMENT_STATUSES.includes(q.payment)) {
      where.push('o.payment_status = ?');
      params.push(q.payment);
    }
    if (q.handler === 'me') {
      where.push('o.handled_by = ?');
      params.push(req.user.id);
    } else if (q.handler === 'unassigned') {
      where.push('o.handled_by IS NULL');
    }
    if (DATE.test(q.from || '')) {
      where.push('o.created_at >= ?');
      params.push(`${q.from} 00:00:00`);
    }
    if (DATE.test(q.to || '')) {
      where.push('o.created_at < DATE_ADD(?, INTERVAL 1 DAY)');
      params.push(q.to);
    }

    const [rows] = await db.query(
      `SELECT o.id, o.order_number, o.status, o.payment_method, o.payment_status,
              o.total_amount, o.created_at,
              CONCAT(c.first_name, ' ', c.last_name) AS customer_name,
              c.email AS customer_email,
              COUNT(oi.id) AS item_lines,
              CONCAT_WS(' ', u.first_name, u.last_name) AS handled_by_name
       FROM orders o
       JOIN customers c ON c.id = o.customers_id
       LEFT JOIN order_items oi ON oi.order_id = o.id
       LEFT JOIN users u ON u.id = o.handled_by
       WHERE ${where.join(' AND ')}
       GROUP BY o.id, c.first_name, c.last_name, c.email, u.first_name, u.last_name
       ORDER BY ${SORTS[q.sort] || SORTS.newest}
       LIMIT 500`,
      params
    );

    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};
