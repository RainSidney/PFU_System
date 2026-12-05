import { db } from '../config/db.js';
import { REVENUE_FILTER, REVENUE_DATE, REVENUE_AMOUNT } from '../services/revenue.js';

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// ---------- GET /api/dashboard : cards and lists ----------
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
};

export const getDashboard = async (req, res) => {
  try {
    // "Last 30 days" = today and the 29 days before it. "Previous 30 days" = the 30 days before that.
    const since30 = `${ymd(daysAgo(29))} 00:00:00`;
    const since60 = `${ymd(daysAgo(59))} 00:00:00`;

    const [
      [[productRow]],
      [[stockRow]],
      [[orderRow]],
      [[customerRow]],
      [[revenueRow]],
      [[orderTrendRow]],
      [[newCustomerRow]],
      [[soldRow]],
      [[latestPending]],
      [[lowestLow]],
      [[firstOut]],
      [lowStockItems],
      [recentOrders],
    ] = await Promise.all([
      db.query(
        `SELECT COALESCE(SUM(is_active = 1), 0) AS active, COALESCE(SUM(is_active = 0), 0) AS inactive
         FROM products`
      ),
      db.query(
        `SELECT COALESCE(SUM(v.stock), 0) AS total_units,
                COALESCE(SUM(v.stock > 0 AND v.stock <= v.low_stock_threshold), 0) AS low_stock,
                COALESCE(SUM(v.stock = 0), 0) AS out_of_stock
         FROM product_variants v
         JOIN products p ON p.id = v.product_id
         WHERE p.is_active = 1`
      ),
      db.query(
        `SELECT COUNT(*) AS total,
                COALESCE(SUM(o.status = 'pending'), 0) AS pending,
                COALESCE(SUM(CASE WHEN ${REVENUE_FILTER} THEN ${REVENUE_AMOUNT} ELSE 0 END), 0) AS revenue
         FROM orders o`
      ),
      db.query('SELECT COUNT(*) AS total FROM customers'),

      // revenue: last 30 days vs the 30 days before
      db.query(
        `SELECT COALESCE(SUM(CASE WHEN ${REVENUE_DATE} >= ? THEN ${REVENUE_AMOUNT} END), 0) AS current_30,
                COALESCE(SUM(CASE WHEN ${REVENUE_DATE} >= ? AND ${REVENUE_DATE} < ? THEN ${REVENUE_AMOUNT} END), 0) AS previous_30
         FROM orders o
         WHERE ${REVENUE_FILTER}`,
        [since30, since60, since30]
      ),
      // orders placed: last 30 days vs the 30 days before
      db.query(
        `SELECT COALESCE(SUM(o.created_at >= ?), 0) AS current_30,
                COALESCE(SUM(o.created_at >= ? AND o.created_at < ?), 0) AS previous_30
         FROM orders o
         WHERE o.created_at >= ?`,
        [since30, since60, since30, since60]
      ),
      db.query('SELECT COUNT(*) AS total FROM customers WHERE created_at >= ?', [since30]),
      // units sold in the last 30 days (used to judge how long the stock will last)
      db.query(
        `SELECT COALESCE(SUM(oi.quantity), 0) AS units
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         WHERE o.status <> 'cancelled' AND o.created_at >= ?`,
        [since30]
      ),

      db.query(
        `SELECT o.id, o.order_number, o.created_at,
                CONCAT(c.first_name, ' ', c.last_name) AS customer_name
         FROM orders o
         JOIN customers c ON c.id = o.customers_id
         WHERE o.status = 'pending'
         ORDER BY o.created_at DESC
         LIMIT 1`
      ),
      db.query(
        `SELECT p.product_name, v.size, v.color, v.stock
         FROM product_variants v
         JOIN products p ON p.id = v.product_id
         WHERE p.is_active = 1 AND v.stock > 0 AND v.stock <= v.low_stock_threshold
         ORDER BY v.stock ASC, p.product_name
         LIMIT 1`
      ),
      db.query(
        `SELECT p.product_name, v.size, v.color
         FROM product_variants v
         JOIN products p ON p.id = v.product_id
         WHERE p.is_active = 1 AND v.stock = 0
         ORDER BY p.product_name, v.size, v.color
         LIMIT 1`
      ),

      db.query(
        `SELECT v.id, p.product_name, v.sku, v.size, v.color, v.stock, v.low_stock_threshold
         FROM product_variants v
         JOIN products p ON p.id = v.product_id
         WHERE p.is_active = 1 AND v.stock <= v.low_stock_threshold
         ORDER BY v.stock ASC, p.product_name
         LIMIT 8`
      ),
      db.query(
        `SELECT o.id, o.order_number, o.status, o.total_amount, o.created_at,
                CONCAT(c.first_name, ' ', c.last_name) AS customer_name
         FROM orders o
         JOIN customers c ON c.id = o.customers_id
         ORDER BY o.created_at DESC
         LIMIT 5`
      ),
    ]);

    res.json({
      stats: {
        totalProducts: Number(productRow.active), // active products (same key as before)
        inactiveProducts: Number(productRow.inactive),
        totalUnits: Number(stockRow.total_units),
        lowStock: Number(stockRow.low_stock),
        outOfStock: Number(stockRow.out_of_stock),
        totalOrders: Number(orderRow.total),
        pendingOrders: Number(orderRow.pending),
        revenue: Number(orderRow.revenue), // all time
        totalCustomers: Number(customerRow.total),
      },
      trends: {
        revenue: { current: Number(revenueRow.current_30), previous: Number(revenueRow.previous_30) },
        orders: { current: Number(orderTrendRow.current_30), previous: Number(orderTrendRow.previous_30) },
        newCustomers: Number(newCustomerRow.total),
        unitsSold30: Number(soldRow.units),
      },
      latestPending: latestPending ?? null,
      lowestLow: lowestLow ?? null,
      firstOut: firstOut ?? null,
      lowStockItems,
      recentOrders,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ---------- GET /api/dashboard/sales?group=day|week|month|year ----------
const GROUPS = {
  day: { periods: 30, sql: `DATE_FORMAT(${REVENUE_DATE}, '%Y-%m-%d')` },
  week: {
    periods: 12,
    sql: `DATE_FORMAT(DATE_SUB(DATE(${REVENUE_DATE}), INTERVAL WEEKDAY(${REVENUE_DATE}) DAY), '%Y-%m-%d')`,
  },
  month: { periods: 12, sql: `DATE_FORMAT(${REVENUE_DATE}, '%Y-%m')` },
  year: { periods: 5, sql: `DATE_FORMAT(${REVENUE_DATE}, '%Y')` },
};

// The list of buckets (periods) the chart should show, oldest first, including empty ones
const buildBuckets = (group, periods) => {
  const today = new Date();
  const out = [];

  for (let i = periods - 1; i >= 0; i--) {
    if (group === 'day') {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      out.push({ key: ymd(d), start: ymd(d) });
    } else if (group === 'week') {
      const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7) - i * 7);
      out.push({ key: ymd(monday), start: ymd(monday) });
    } else if (group === 'month') {
      const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
      out.push({ key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}`, start: ymd(d) });
    } else {
      const d = new Date(today.getFullYear() - i, 0, 1);
      out.push({ key: String(d.getFullYear()), start: ymd(d) });
    }
  }
  return out;
};

export const getSales = async (req, res) => {
  try {
    const group = GROUPS[req.query.group] ? req.query.group : 'day';
    const { periods, sql } = GROUPS[group];

    const buckets = buildBuckets(group, periods);

    const [rows] = await db.query(
      `SELECT ${sql} AS bucket, SUM(${REVENUE_AMOUNT}) AS revenue, COUNT(*) AS orders
       FROM orders o
       WHERE ${REVENUE_FILTER} AND ${REVENUE_DATE} >= ?
       GROUP BY bucket
       ORDER BY bucket`,
      [`${buckets[0].start} 00:00:00`]
    );

    const byKey = new Map(rows.map((r) => [r.bucket, r]));
    const points = buckets.map((b) => ({
      key: b.key,
      revenue: Number(byKey.get(b.key)?.revenue || 0),
      orders: Number(byKey.get(b.key)?.orders || 0),
    }));

    res.json({
      group,
      points,
      totals: {
        revenue: points.reduce((s, p) => s + p.revenue, 0),
        orders: points.reduce((s, p) => s + p.orders, 0),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ---------- GET /api/dashboard/best-sellers?by=product|variant&range=7d|30d|90d|12m|all ----------
const RANGE_DAYS = { '7d': 7, '30d': 30, '90d': 90, '12m': 365 };

export const getBestSellers = async (req, res) => {
  try {
    const by = req.query.by === 'variant' ? 'variant' : 'product';
    const range = req.query.range in RANGE_DAYS ? req.query.range : req.query.range === 'all' ? 'all' : '30d';

    const where = ["o.status <> 'cancelled'"];
    const params = [];
    if (range !== 'all') {
      const since = new Date();
      since.setDate(since.getDate() - RANGE_DAYS[range]);
      where.push('o.created_at >= ?');
      params.push(`${ymd(since)} 00:00:00`);
    }

    const labelSql =
      by === 'variant'
        ? "CONCAT(p.product_name, ' (', v.size, ' / ', v.color, ')')"
        : 'p.product_name';
    const groupSql = by === 'variant' ? 'v.id, p.product_name, v.size, v.color' : 'p.id, p.product_name';

    const joins = `FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       JOIN product_variants v ON v.id = oi.variant_id
       JOIN products p ON p.id = v.product_id
       WHERE ${where.join(' AND ')}`;

    const [top] = await db.query(
      `SELECT ${labelSql} AS label, SUM(oi.quantity) AS units, SUM(oi.quantity * oi.unit_price) AS revenue
       ${joins}
       GROUP BY ${groupSql}
       ORDER BY units DESC
       LIMIT 5`,
      params
    );
    const [[total]] = await db.query(`SELECT COALESCE(SUM(oi.quantity), 0) AS units ${joins}`, params);

    const items = top.map((r) => ({ label: r.label, units: Number(r.units), revenue: Number(r.revenue) }));
    const others = Number(total.units) - items.reduce((s, i) => s + i.units, 0);
    if (others > 0) items.push({ label: 'Others', units: others, revenue: null });

    res.json({ by, range, items, total_units: Number(total.units) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};
