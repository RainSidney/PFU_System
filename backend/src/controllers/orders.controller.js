import { db } from '../config/db.js';
import { sendOrderStatusEmail } from '../services/email.js';

// The fulfilment steps. Money is tracked separately in payment_status (see updateOrderPayment).
const TRANSITIONS = {
  pending:   ['confirmed', 'cancelled'],
  confirmed: ['packed', 'cancelled'],
  packed:    ['shipped', 'cancelled'],
  shipped:   ['completed', 'cancelled'], // a refused or failed delivery is cancelled and the stock goes back
  completed: [],
  cancelled: [],
};

// Stock is taken when the customer places the order, so every status except cancelled holds it.
const HOLDS_STOCK = ['pending', 'confirmed', 'packed', 'shipped', 'completed'];

export const getOrders = async (req, res) => {
    try {
        const { status } = req.query;
        const values = [];

        let sql = `
            SELECT o.id, o.status, o.total_amount, o.created_at,
                CONCAT(c.first_name, ' ', c.last_name) AS customer_name,
                COUNT(oi.id) AS item_lines
            FROM orders o
            JOIN customers c ON c.id = o.customers_id
            LEFT JOIN order_items oi ON oi.order_id = o.id
        `;

        if (status) {
            sql += ` WHERE o.status = ?`;
            values.push(status);
        }

        sql += `
            GROUP BY o.id, c.first_name, c.last_name
            ORDER BY o.created_at DESC
        `;

        const [rows] = await db.query(sql, values);
        res.json(rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

export const getOrdersByID = async (req, res) => {
    const { id } = req.params;
    try {
        const [orders] = await db.query(`
            SELECT o.*,
                CONCAT(c.first_name, ' ', c.last_name) AS customer_name,
                c.email AS customer_email,
                c.phone AS customer_phone,
                CONCAT_WS(' ', pb.first_name, pb.last_name) AS paid_by_name
            FROM orders o
            JOIN customers c ON c.id = o.customers_id
            LEFT JOIN users pb ON pb.id = o.paid_by
            WHERE o.id = ?
        `, [id]);

        const order = orders[0];

        if (!order) {
            return res.status(404).json({ message: 'Order not found'});
        }

        const [items] = await db.query(`
            SELECT oi.id, oi.quantity, oi.unit_price,
                v.sku, v.size, v.color, p.product_name
            FROM order_items oi
            JOIN product_variants v ON v.id = oi.variant_id
            JOIN products p ON p.id = v.product_id
            WHERE oi.order_id = ?
        `, [id]);
        const [returns] = await db.query(`
            SELECT id, return_number, status, reason, resolution, refund_amount, created_at
            FROM order_returns
            WHERE order_id = ?
            ORDER BY id DESC
        `, [id]);

        res.json({ ...order, items, returns });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server Error' });
    }
};

export const updateOrderStatus = async (req, res) => {
  const { status: newStatus } = req.body;
  const orderId = req.params.id;
  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();

    const [orders] = await conn.query(
      'SELECT status, payment_method, payment_status FROM orders WHERE id = ? FOR UPDATE', [orderId]
    );
    if (orders.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: 'Order not found' });
    }
    const { status: oldStatus, payment_method, payment_status } = orders[0];

    if (!TRANSITIONS[oldStatus]?.includes(newStatus)) {
        await conn.rollback();
        return res.status(400).json({
            message: `Cannot transition order from '${oldStatus}' to '${newStatus}'`,
        });
    }

    // Transfer and e-wallet orders must have their payment checked before they are confirmed.
    // Cash on delivery can be confirmed straight away: the cash comes later.
    if (newStatus === 'confirmed' && payment_method !== 'cod' && payment_status !== 'paid') {
      await conn.rollback();
      return res.status(409).json({
        message: 'Verify the payment first: click "Mark payment received", then confirm the order.',
      });
    }

    // Cancelling gives the stock back (it was taken when the order was placed)
    const restore = HOLDS_STOCK.includes(oldStatus) && newStatus === 'cancelled';

    if (restore) {
      const [items] = await conn.query(`
        SELECT oi.variant_id, oi.quantity
        FROM order_items oi
        WHERE oi.order_id = ?
        ORDER BY oi.variant_id`, [orderId]
      );

      for (const item of items) {
        await conn.query(
          'UPDATE product_variants SET stock = stock + ? WHERE id = ?',
          [item.quantity, item.variant_id]
        );
      }

      if (items.length > 0) {
        await conn.query(
          'INSERT INTO stock_movements (variant_id, change_qty, reason, order_id, user_id) VALUES ?',
          [items.map((i) => [i.variant_id, i.quantity, 'order_cancelled', orderId, req.user.id])]
        );
      }
    }

    await conn.query(
      `UPDATE orders
       SET status = ?, handled_by = ?,
           cancelled_reason = CASE WHEN ? = 'cancelled' THEN COALESCE(cancelled_reason, 'Cancelled by staff') ELSE cancelled_reason END,
           completed_at = CASE WHEN ? = 'completed' THEN NOW() ELSE completed_at END
       WHERE id = ?`,
      [newStatus, req.user.id, newStatus, newStatus, orderId]
    );

    await conn.commit();

    // Tell the customer about the new step. Done after the commit: the status
    // change must stand even if the mail server is down (sendMail never throws).
    try {
      const [info] = await db.query(
        `SELECT o.order_number, o.courier, o.tracking_number, o.cancelled_reason,
                c.email, c.first_name
         FROM orders o
         JOIN customers c ON c.id = o.customers_id
         WHERE o.id = ?`,
        [orderId]
      );
      if (info[0]) {
        sendOrderStatusEmail({
          customer: { email: info[0].email, first_name: info[0].first_name },
          order: info[0],
          status: newStatus,
        });
      }
    } catch (mailErr) {
      console.error('Order status email lookup failed:', mailErr.message);
    }

    res.json({ message: 'Status updated' });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  } finally {
    conn.release();
  }
};

// PATCH /api/orders/:id/payment   body: { action: 'received' | 'refunded', reference? }
// Staff and admin record that the money arrived (cash collected, courier remittance, transfer verified).
export const updateOrderPayment = async (req, res) => {
  const { action, reference } = req.body;
  const orderId = req.params.id;
  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();

    // FOR UPDATE: two people clicking at the same moment cannot both record the payment
    const [orders] = await conn.query(
      'SELECT status, payment_method, payment_status FROM orders WHERE id = ? FOR UPDATE', [orderId]
    );
    if (orders.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: 'Order not found' });
    }
    const { status, payment_method, payment_status } = orders[0];

    if (action === 'received') {
      if (status === 'cancelled') {
        await conn.rollback();
        return res.status(409).json({ message: 'This order is cancelled' });
      }
      if (payment_status === 'paid') {
        await conn.rollback();
        return res.status(409).json({ message: 'The payment was already recorded' });
      }
      if (!['unpaid', 'awaiting_verification', 'failed'].includes(payment_status)) {
        await conn.rollback();
        return res.status(409).json({ message: `A ${payment_status} payment cannot be marked as received` });
      }
      if (payment_method === 'cod' && status === 'pending') {
        await conn.rollback();
        return res.status(409).json({
          message: 'Confirm the order first. Cash on delivery is collected when the parcel is delivered.',
        });
      }

      await conn.query(
        `UPDATE orders
         SET payment_status = 'paid', paid_at = NOW(), paid_by = ?, handled_by = ?,
             payment_reference = COALESCE(NULLIF(?, ''), payment_reference)
         WHERE id = ?`,
        [req.user.id, req.user.id, reference || '', orderId]
      );
    } else {
      // refunded
      if (!(status === 'cancelled' && payment_status === 'paid')) {
        await conn.rollback();
        return res.status(409).json({
          message: 'Only a cancelled order that was paid can be marked as refunded',
        });
      }

      await conn.query(
        "UPDATE orders SET payment_status = 'refunded', refunded_amount = total_amount, handled_by = ? WHERE id = ?",
        [req.user.id, orderId]
      );
    }

    await conn.commit();
    res.json({ message: action === 'received' ? 'Payment recorded' : 'Marked as refunded' });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  } finally {
    conn.release();
  }
};
