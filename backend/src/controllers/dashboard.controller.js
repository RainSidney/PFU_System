import { db } from '../config/db.js';

// Orders in these statuses count as real sales
const REVENUE = "('paid', 'packed', 'shipped', 'completed')";

const pad = (n) => String(n).padStart(2, '0');
const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const getDashboard = async (req, res) => {
  try {
    const [
      [[productRow]],
      [[stockRow]],
      [[orderRow]],
      [[customerRow]],
      [salesRows],
      [statusRows],
      [lowStockItems],
      [recentOrders],
    ] = await Promise.all([
      db.query('SELECT COUNT(*) AS total FROM products WHERE is_active = 1'),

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
                COALESCE(SUM(status = 'pending'), 0) AS pending,
                COALESCE(SUM(CASE WHEN status IN ${REVENUE} THEN total_amount ELSE 0 END), 0) AS revenue
         FROM orders`
      ),

      db.query('SELECT COUNT(*) AS total FROM customers'),

      db.query(
        `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS sale_date,
                SUM(total_amount) AS revenue
         FROM orders
         WHERE status IN ${REVENUE}
           AND created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
         GROUP BY sale_date
         ORDER BY sale_date`
      ),

      db.query('SELECT status, COUNT(*) AS total FROM orders GROUP BY status'),

      db.query(
        `SELECT v.id, p.product_name, v.sku, v.size, v.color, v.stock, v.low_stock_threshold
         FROM product_variants v
         JOIN products p ON p.id = v.product_id
         WHERE p.is_active = 1 AND v.stock <= v.low_stock_threshold
         ORDER BY v.stock ASC, p.product_name
         LIMIT 8`
      ),

      db.query(
        `SELECT o.id, o.status, o.total_amount, o.created_at,
                CONCAT(c.first_name, ' ', c.last_name) AS customer_name
         FROM orders o
         JOIN customers c ON c.id = o.customers_id
         ORDER BY o.created_at DESC
         LIMIT 5`
      ),
    ]);

    // Fill in days with no sales so the chart always shows 7 bars
    const revenueByDay = Object.fromEntries(
      salesRows.map((r) => [r.sale_date, Number(r.revenue)])
    );
    const salesLast7Days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = toKey(d);
      salesLast7Days.push({ date: key, revenue: revenueByDay[key] || 0 });
    }

    res.json({
      stats: {
        totalProducts: Number(productRow.total),
        totalUnits: Number(stockRow.total_units),
        lowStock: Number(stockRow.low_stock),
        outOfStock: Number(stockRow.out_of_stock),
        totalOrders: Number(orderRow.total),
        pendingOrders: Number(orderRow.pending),
        revenue: Number(orderRow.revenue),
        totalCustomers: Number(customerRow.total),
      },
      salesLast7Days,
      ordersByStatus: statusRows.map((r) => ({ status: r.status, total: Number(r.total) })),
      lowStockItems,
      recentOrders,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};
