import { db } from '../config/db.js';
import { CATEGORY_NAME_COL } from '../config/schema.js';
import { toCsv } from '../services/csv.js';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const catCol = `c.\`${CATEGORY_NAME_COL}\``;
const money = (v) => Number(v || 0).toFixed(2);
const MAX_ROWS = 50000;

// Each report: a title, its columns, and a function that returns the rows
const REPORTS = {
  orders: {
    title: 'Orders',
    usesRange: true,
    columns: [
      { key: 'order_ref', label: 'Order' },
      { key: 'placed_at', label: 'Placed' },
      { key: 'customer', label: 'Customer' },
      { key: 'email', label: 'Email' },
      { key: 'status', label: 'Status' },
      { key: 'payment_method', label: 'Payment method' },
      { key: 'payment_status', label: 'Payment status' },
      { key: 'units', label: 'Units' },
      { key: 'total', label: 'Total' },
      { key: 'refunded', label: 'Refunded' },
      { key: 'handled_by', label: 'Handled by' },
    ],
    run: async (from, to) => {
      const [rows] = await db.query(
        `SELECT COALESCE(o.order_number, CONCAT('#', o.id)) AS order_ref,
                DATE_FORMAT(o.created_at, '%Y-%m-%d %H:%i') AS placed_at,
                CONCAT(c.first_name, ' ', c.last_name) AS customer, c.email,
                o.status, o.payment_method, o.payment_status,
                COALESCE(SUM(oi.quantity), 0) AS units, o.total_amount AS total, o.refunded_amount AS refunded,
                CONCAT_WS(' ', u.first_name, u.last_name) AS handled_by
         FROM orders o
         JOIN customers c ON c.id = o.customers_id
         LEFT JOIN order_items oi ON oi.order_id = o.id
         LEFT JOIN users u ON u.id = o.handled_by
         WHERE o.created_at >= ? AND o.created_at < DATE_ADD(?, INTERVAL 1 DAY)
         GROUP BY o.id, c.first_name, c.last_name, c.email, u.first_name, u.last_name
         ORDER BY o.created_at DESC
         LIMIT ${MAX_ROWS}`,
        [`${from} 00:00:00`, to]
      );
      return rows.map((r) => ({ ...r, units: Number(r.units), total: money(r.total), refunded: money(r.refunded) }));
    },
  },

  'sales-by-product': {
    title: 'Sales by product',
    usesRange: true,
    columns: [
      { key: 'product', label: 'Product' },
      { key: 'category', label: 'Category' },
      { key: 'units_sold', label: 'Units sold' },
      { key: 'orders', label: 'Orders' },
      { key: 'revenue', label: 'Revenue' },
    ],
    run: async (from, to) => {
      const [rows] = await db.query(
        `SELECT p.product_name AS product, COALESCE(${catCol}, 'Uncategorized') AS category,
                SUM(oi.quantity) AS units_sold, COUNT(DISTINCT o.id) AS orders,
                SUM(oi.quantity * oi.unit_price) AS revenue
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         JOIN product_variants v ON v.id = oi.variant_id
         JOIN products p ON p.id = v.product_id
         LEFT JOIN categories c ON c.id = p.category_id
         WHERE o.status <> 'cancelled'
           AND o.created_at >= ? AND o.created_at < DATE_ADD(?, INTERVAL 1 DAY)
         GROUP BY p.id, p.product_name, ${catCol}
         ORDER BY revenue DESC
         LIMIT ${MAX_ROWS}`,
        [`${from} 00:00:00`, to]
      );
      return rows.map((r) => ({
        ...r,
        units_sold: Number(r.units_sold),
        orders: Number(r.orders),
        revenue: money(r.revenue),
      }));
    },
  },

  inventory: {
    title: 'Inventory and stock levels',
    usesRange: false,
    columns: [
      { key: 'product', label: 'Product' },
      { key: 'category', label: 'Category' },
      { key: 'sku', label: 'SKU' },
      { key: 'size', label: 'Size' },
      { key: 'color', label: 'Color' },
      { key: 'stock', label: 'Stock' },
      { key: 'low_stock_at', label: 'Low stock at' },
      { key: 'stock_status', label: 'Stock status' },
      { key: 'price', label: 'Price' },
      { key: 'stock_value', label: 'Stock value' },
      { key: 'product_status', label: 'Product' },
    ],
    run: async () => {
      const [rows] = await db.query(
        `SELECT p.product_name AS product, COALESCE(${catCol}, 'Uncategorized') AS category,
                v.sku, v.size, v.color, v.stock, v.low_stock_threshold AS low_stock_at,
                CASE WHEN v.stock = 0 THEN 'Out of stock'
                     WHEN v.stock <= v.low_stock_threshold THEN 'Low stock'
                     ELSE 'In stock' END AS stock_status,
                p.price, (v.stock * p.price) AS stock_value,
                IF(p.is_active, 'Active', 'Inactive') AS product_status
         FROM product_variants v
         JOIN products p ON p.id = v.product_id
         LEFT JOIN categories c ON c.id = p.category_id
         ORDER BY p.product_name, v.size, v.color
         LIMIT ${MAX_ROWS}`
      );
      return rows.map((r) => ({ ...r, price: money(r.price), stock_value: money(r.stock_value) }));
    },
  },

  customers: {
    title: 'Customers',
    usesRange: true,
    columns: [
      { key: 'customer', label: 'Customer' },
      { key: 'email', label: 'Email' },
      { key: 'phone', label: 'Phone' },
      { key: 'joined', label: 'Joined' },
      { key: 'orders', label: 'Orders in range' },
      { key: 'total_spent', label: 'Spent in range' },
    ],
    run: async (from, to) => {
      const [rows] = await db.query(
        `SELECT CONCAT(c.first_name, ' ', c.last_name) AS customer, c.email, c.phone,
                DATE_FORMAT(c.created_at, '%Y-%m-%d') AS joined,
                COUNT(o.id) AS orders,
                COALESCE(SUM(CASE WHEN o.status <> 'cancelled' THEN o.total_amount END), 0) AS total_spent
         FROM customers c
         LEFT JOIN orders o ON o.customers_id = c.id
           AND o.created_at >= ? AND o.created_at < DATE_ADD(?, INTERVAL 1 DAY)
         GROUP BY c.id, c.first_name, c.last_name, c.email, c.phone, c.created_at
         ORDER BY total_spent DESC
         LIMIT ${MAX_ROWS}`,
        [`${from} 00:00:00`, to]
      );
      return rows.map((r) => ({ ...r, orders: Number(r.orders), total_spent: money(r.total_spent) }));
    },
  },
};

const isoDay = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// GET /api/reports/:type?from=&to=&format=json|csv   (admin only)
export const getReport = async (req, res) => {
  try {
    const report = REPORTS[req.params.type];
    if (!report) return res.status(404).json({ message: 'Unknown report' });

    const today = new Date();
    const monthAgo = new Date();
    monthAgo.setDate(monthAgo.getDate() - 30);

    const from = DATE.test(req.query.from || '') ? req.query.from : isoDay(monthAgo);
    const to = DATE.test(req.query.to || '') ? req.query.to : isoDay(today);
    if (from > to) return res.status(400).json({ message: 'The start date must be before the end date' });

    const rows = await report.run(from, to);

    if (req.query.format === 'csv') {
      const name = report.usesRange ? `pfu-${req.params.type}-${from}_to_${to}.csv` : `pfu-${req.params.type}-${isoDay(today)}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
      return res.send(toCsv(report.columns, rows));
    }

    res.json({
      type: req.params.type,
      title: report.title,
      uses_range: report.usesRange,
      from,
      to,
      columns: report.columns,
      rows: rows.slice(0, 100),
      total: rows.length,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};
