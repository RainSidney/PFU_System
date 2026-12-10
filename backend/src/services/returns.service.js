import { db } from '../config/db.js';
import { publicMediaUrl } from '../config/uploads.js';
import { HttpError } from '../utils/httpError.js';
import { getSettings } from './settings.js';
import { sendMail } from './email.js';

const storeUrl = () => process.env.STORE_ORIGIN || 'http://localhost:5174';

// Everything the return form and the order page need to know about ONE order:
// is it inside the return window, and how many of each item can still be returned?
export const loadOrderReturnInfo = async (conn, orderNumber, customerId, { lock = false } = {}) => {
  const settings = await getSettings(conn);
  const days = Math.floor(Number(settings.return_window_days)) || 7;

  const [orders] = await conn.query(
    `SELECT id, order_number, status, completed_at,
            (completed_at IS NOT NULL AND completed_at >= DATE_SUB(NOW(), INTERVAL ? DAY)) AS in_window,
            DATE_FORMAT(DATE_ADD(completed_at, INTERVAL ? DAY), '%Y-%m-%d') AS window_ends
     FROM orders WHERE order_number = ? AND customers_id = ?${lock ? ' FOR UPDATE' : ''}`,
    [days, days, orderNumber, customerId]
  );
  const order = orders[0];
  if (!order) throw new HttpError(404, 'Order not found');

  // Requests that were rejected or cancelled free their items up again
  const [rows] = await conn.query(
    `SELECT oi.id AS order_item_id, oi.variant_id, oi.quantity, oi.unit_price,
            COALESCE(oi.product_name, p.product_name) AS product_name,
            COALESCE(oi.variant_label, CONCAT(v.size, ' / ', v.color)) AS variant_label,
            COALESCE(oi.image_url, p.image_url) AS image_url,
            COALESCE((
              SELECT SUM(ri.quantity)
              FROM order_return_items ri
              JOIN order_returns r ON r.id = ri.return_id
              WHERE ri.order_item_id = oi.id AND r.status NOT IN ('rejected', 'cancelled')
            ), 0) AS already_returned
     FROM order_items oi
     JOIN product_variants v ON v.id = oi.variant_id
     JOIN products p ON p.id = v.product_id
     WHERE oi.order_id = ?
     ORDER BY oi.id`,
    [order.id]
  );

  const items = rows.map((r) => ({
    order_item_id: r.order_item_id,
    variant_id: r.variant_id,
    product_name: r.product_name,
    variant_label: r.variant_label,
    image_url: publicMediaUrl(r.image_url),
    quantity: Number(r.quantity),
    returnable: Math.max(0, Number(r.quantity) - Number(r.already_returned)),
  }));

  let eligible = true;
  let reason = null;
  if (order.status !== 'completed') {
    eligible = false;
    reason = 'Only delivered orders can be returned.';
  } else if (!order.in_window) {
    eligible = false;
    reason = `The ${days}-day return window ${order.window_ends ? `ended on ${order.window_ends}` : 'has passed'}.`;
  } else if (!items.some((i) => i.returnable > 0)) {
    eligible = false;
    reason = 'Every item in this order already has a return request.';
  }

  return { order, days, settings, items, eligible, reason };
};

export const createReturn = async ({ customer, orderNumber, reason, details, items, files = [] }) => {
  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();

    // The order row is locked, so two requests for the same order cannot both pass the checks
    const info = await loadOrderReturnInfo(conn, orderNumber, customer.id, { lock: true });
    if (!info.eligible) throw new HttpError(409, info.reason);

    const byId = new Map(info.items.map((i) => [i.order_item_id, i]));
    const seen = new Set();
    for (const it of items) {
      const row = byId.get(it.orderItemId);
      if (!row || seen.has(it.orderItemId)) {
        throw new HttpError(400, 'One of the selected items is not part of this order');
      }
      seen.add(it.orderItemId);
      if (it.quantity > row.returnable) {
        throw new HttpError(409, `You can return at most ${row.returnable} of "${row.product_name}"`);
      }
    }

    const [result] = await conn.query(
      'INSERT INTO order_returns (order_id, customer_id, reason, details) VALUES (?, ?, ?, ?)',
      [info.order.id, customer.id, reason, details || null]
    );
    const returnId = result.insertId;
    const returnNumber = `RET-${new Date().getFullYear()}-${String(returnId).padStart(6, '0')}`;

    await conn.query('UPDATE order_returns SET return_number = ? WHERE id = ?', [returnNumber, returnId]);
    await conn.query(
      'INSERT INTO order_return_items (return_id, order_item_id, variant_id, quantity) VALUES ?',
      [items.map((it) => [returnId, it.orderItemId, byId.get(it.orderItemId).variant_id, it.quantity])]
    );

    // Photos arrive with the request and are saved in the same transaction
    if (files.length > 0) {
      await conn.query('INSERT INTO order_return_images (return_id, filename) VALUES ?', [
        files.map((f) => [returnId, f.filename]),
      ]);
    }

    await conn.commit();

    // After the commit; a failed email never blocks the request
    sendMail({
      to: customer.email,
      subject: `Return request ${returnNumber} received`,
      text: `Hi ${customer.first_name}, we received your return request ${returnNumber} for order ${orderNumber}. We will review it and email you. Track it here: ${storeUrl()}/account/orders/${orderNumber}`,
    });
    if (info.settings.support_email) {
      sendMail({
        to: info.settings.support_email,
        subject: `New return request ${returnNumber}`,
        text: `Order ${orderNumber}, reason: ${reason}.\n${details || ''}`,
      });
    }

    return { returnNumber };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

export const cancelReturnByCustomer = async ({ returnNumber, customerId }) => {
  const [result] = await db.query(
    "UPDATE order_returns SET status = 'cancelled' WHERE return_number = ? AND customer_id = ? AND status = 'requested'",
    [returnNumber, customerId]
  );
  if (result.affectedRows === 0) {
    throw new HttpError(409, 'This return request can no longer be cancelled');
  }
};
