import { db } from '../config/db.js';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ENTITIES = ['order', 'return', 'review', 'product', 'variant', 'staff', 'category', 'user'];

const parseDetails = (d) => {
  if (!d) return null;
  if (typeof d === 'string') {
    try {
      return JSON.parse(d);
    } catch {
      return null;
    }
  }
  return d;
};

const shape = (r) => ({
  id: r.id,
  created_at: r.created_at,
  action: r.action,
  entity_type: r.entity_type,
  entity_id: r.entity_id,
  summary: r.summary,
  details: parseDetails(r.details),
  user_id: r.user_id,
  user_name: r.user_name || 'Deleted user',
  user_role: r.user_role || null,
});

const SELECT = `SELECT a.id, a.created_at, a.action, a.entity_type, a.entity_id, a.summary, a.details, a.user_id,
                       CONCAT_WS(' ', u.first_name, u.last_name) AS user_name, u.acc_role AS user_role
                FROM activity_log a
                LEFT JOIN users u ON u.id = a.user_id`;

// Admin only: GET /api/activity?user=&entity=&action=&q=&from=&to=&page=&limit=
export const listActivity = async (req, res) => {
  try {
    const q = req.query;
    const page = Math.max(1, parseInt(q.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(q.limit, 10) || 25));

    const where = ['1 = 1'];
    const params = [];

    if (Number(q.user)) {
      where.push('a.user_id = ?');
      params.push(Number(q.user));
    }
    if (ENTITIES.includes(q.entity)) {
      where.push('a.entity_type = ?');
      params.push(q.entity);
    }
    if (/^[a-z_]{1,40}$/.test(q.action || '')) {
      where.push('a.action = ?');
      params.push(q.action);
    }
    const text = String(q.q || '').trim().slice(0, 80);
    if (text) {
      where.push('a.summary LIKE ?');
      params.push(`%${text}%`);
    }
    if (DATE.test(q.from || '')) {
      where.push('a.created_at >= ?');
      params.push(`${q.from} 00:00:00`);
    }
    if (DATE.test(q.to || '')) {
      where.push('a.created_at < DATE_ADD(?, INTERVAL 1 DAY)');
      params.push(q.to);
    }

    const whereSql = where.join(' AND ');

    const [[count]] = await db.query(`SELECT COUNT(*) AS total FROM activity_log a WHERE ${whereSql}`, params);
    const [rows] = await db.query(
      `${SELECT} WHERE ${whereSql} ORDER BY a.created_at DESC, a.id DESC LIMIT ? OFFSET ?`,
      [...params, limit, (page - 1) * limit]
    );

    res.json({ data: rows.map(shape), page, limit, total: Number(count.total) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Staff and admin: GET /api/activity/order/:id  (who touched this order, newest first)
export const orderHistory = async (req, res) => {
  try {
    const [rows] = await db.query(
      `${SELECT} WHERE a.entity_type = 'order' AND a.entity_id = ? ORDER BY a.created_at DESC, a.id DESC LIMIT 100`,
      [Number(req.params.id)]
    );
    res.json(rows.map(shape));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Staff and admin: GET /api/activity/return/:id  (who handled this return, newest first)
export const returnHistory = async (req, res) => {
  try {
    const [rows] = await db.query(
      `${SELECT} WHERE a.entity_type = 'return' AND a.entity_id = ? ORDER BY a.created_at DESC, a.id DESC LIMIT 100`,
      [Number(req.params.id)]
    );
    res.json(rows.map(shape));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};
