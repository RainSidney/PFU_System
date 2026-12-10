import { db } from '../config/db.js';
import { publicMediaUrl } from '../config/uploads.js';
import { HttpError } from '../utils/httpError.js';
import { getSettings } from './settings.js';
import { sendOrderPlacedEmail } from './email.js';

export const MAX_PER_LINE = 10;

// Money is calculated in cents (whole numbers) to avoid floating point errors
const cents = (value) => Math.round(Number(value) * 100);

// Looks up every cart line in the database. Prices ALWAYS come from here, never from the browser.
export const loadLines = async (conn, items) => {
  const merged = new Map();
  for (const item of items) {
    merged.set(item.variantId, (merged.get(item.variantId) || 0) + item.quantity);
  }

  // Sorted ids mean concurrent orders touch rows in the same order (avoids deadlocks)
  const ids = [...merged.keys()].sort((a, b) => a - b);
  if (ids.length === 0) return [];

  const [rows] = await conn.query(
    `SELECT v.id, v.sku, v.size, v.color, v.stock,
            p.id AS product_id, p.product_name, p.image_url, p.price, p.sale_price, p.is_active
     FROM product_variants v
     JOIN products p ON p.id = v.product_id
     WHERE v.id IN (?)`,
    [ids]
  );
  const byId = new Map(rows.map((r) => [r.id, r]));

  return ids.map((id) => {
    const quantity = merged.get(id);
    const r = byId.get(id);

    if (!r || !r.is_active) {
      return { variantId: id, quantity, ok: false, warning: 'This item is no longer available' };
    }

    const unitCents = cents(r.sale_price ?? r.price);
    const cap = Math.min(r.stock, MAX_PER_LINE);
    let ok = true;
    let warning = null;

    if (r.stock <= 0) {
      ok = false;
      warning = 'Sold out';
    } else if (quantity > cap) {
      ok = false;
      warning = `Only ${cap} available`;
    }

    return {
      variantId: id,
      productId: r.product_id,
      name: r.product_name,
      size: r.size,
      color: r.color,
      sku: r.sku,
      image_url: publicMediaUrl(r.image_url),
      unitCents,
      quantity,
      lineCents: unitCents * quantity,
      available_quantity: cap,
      ok,
      warning,
    };
  });
};

export const totalsFor = (lines, settings) => {
  const subtotal = lines.reduce((sum, l) => sum + (l.lineCents || 0), 0);
  const threshold = cents(settings.free_shipping_threshold || 0);
  const fee = cents(settings.shipping_fee || 0);
  const free = subtotal === 0 || (threshold > 0 && subtotal >= threshold);
  const shipping = free ? 0 : fee;
  return { subtotal, shipping, total: subtotal + shipping };
};

export const toPublicLine = (l) => ({
  variantId: l.variantId,
  productId: l.productId,
  name: l.name,
  size: l.size,
  color: l.color,
  image_url: l.image_url,
  unit_price: l.unitCents != null ? l.unitCents / 100 : null,
  quantity: l.quantity,
  line_total: l.lineCents != null ? l.lineCents / 100 : null,
  available_quantity: l.available_quantity ?? 0,
  ok: l.ok,
  warning: l.warning,
});

const instructionsFor = (settings, method) =>
  method === 'bank_transfer'
    ? settings.bank_instructions
    : method === 'ewallet'
    ? settings.ewallet_instructions
    : null;

// Everything below runs in ONE transaction: either the whole order exists, or nothing changed.
export const placeOrder = async ({ customer, items, address, paymentMethod, note, idempotencyKey }) => {
  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();

    // Same key again (double click, retry): return the original order instead of making a second one
    if (idempotencyKey) {
      const [dupe] = await conn.query(
        `SELECT id, order_number, total_amount, payment_method
         FROM orders WHERE idempotency_key = ? AND customers_id = ?`,
        [idempotencyKey, customer.id]
      );
      if (dupe[0]) {
        await conn.rollback();
        return { order: dupe[0], reused: true };
      }
    }

    const settings = await getSettings(conn);
    const allowed = (settings.payment_methods || 'cod').split(',').map((m) => m.trim());
    if (!allowed.includes(paymentMethod)) {
      throw new HttpError(400, 'That payment method is not available');
    }

    const lines = await loadLines(conn, items);
    const bad = lines.find((l) => !l.ok);
    if (bad) {
      const label = bad.name ? `${bad.name} (${bad.size} / ${bad.color})` : 'An item in your cart';
      throw new HttpError(409, `${label}: ${bad.warning}`, { code: 'CART_CHANGED' });
    }

    const { subtotal, shipping, total } = totalsFor(lines, settings);
    const prepaid = paymentMethod !== 'cod';
    const hours = Math.floor(Number(settings.order_expiry_hours)) || 24;

    const addressText = [
      address.recipient_name,
      address.phone,
      address.line1,
      address.line2,
      `${address.city}, ${address.province} ${address.postal_code}`,
    ]
      .filter(Boolean)
      .join(', ');

    const [result] = await conn.query('INSERT INTO orders SET ?', [
      {
        customers_id: customer.id,
        status: 'pending',
        payment_method: paymentMethod,
        payment_status: 'unpaid',
        subtotal: subtotal / 100,
        shipping_fee: shipping / 100,
        discount_total: 0,
        total_amount: total / 100,
        shipping_name: address.recipient_name,
        shipping_phone: address.phone,
        shipping_line1: address.line1,
        shipping_line2: address.line2 || null,
        shipping_city: address.city,
        shipping_province: address.province,
        shipping_postal_code: address.postal_code,
        shipping_address: addressText,
        customer_email: customer.email,
        notes: note || null,
        idempotency_key: idempotencyKey || null,
        // unpaid transfer orders expire; COD orders do not
        expires_at: prepaid
          ? { toSqlString: () => `DATE_ADD(NOW(), INTERVAL ${hours} HOUR)` }
          : null,
      },
    ]);

    const orderId = result.insertId;
    const orderNumber = `PFU-${new Date().getFullYear()}-${String(orderId).padStart(6, '0')}`;
    await conn.query('UPDATE orders SET order_number = ? WHERE id = ?', [orderNumber, orderId]);

    // Reserve stock. The "AND stock >= ?" makes the check and the change one atomic step,
    // so two customers can never both buy the last unit.
    for (const l of lines) {
      const [r] = await conn.query(
        'UPDATE product_variants SET stock = stock - ? WHERE id = ? AND stock >= ?',
        [l.quantity, l.variantId, l.quantity]
      );
      if (r.affectedRows === 0) {
        throw new HttpError(409, `${l.name} (${l.size} / ${l.color}): not enough stock`, {
          code: 'CART_CHANGED',
        });
      }
    }

    await conn.query(
      `INSERT INTO order_items
         (order_id, variant_id, quantity, unit_price, product_name, variant_label, sku, image_url, line_total)
       VALUES ?`,
      [
        lines.map((l) => [
          orderId,
          l.variantId,
          l.quantity,
          l.unitCents / 100,
          l.name,
          `${l.size} / ${l.color}`,
          l.sku,
          l.image_url,
          l.lineCents / 100,
        ]),
      ]
    );

    await conn.query(
      'INSERT INTO stock_movements (variant_id, change_qty, reason, order_id) VALUES ?',
      [lines.map((l) => [l.variantId, -l.quantity, 'order_placed', orderId])]
    );

    await conn.commit();

    const order = {
      id: orderId,
      order_number: orderNumber,
      total_amount: total / 100,
      payment_method: paymentMethod,
    };

    // After the commit, and never blocks the response
    sendOrderPlacedEmail({
      customer,
      order,
      lines,
      instructions: instructionsFor(settings, paymentMethod),
    });

    return { order, reused: false };
  } catch (err) {
    await conn.rollback();

    // Two identical requests at the same instant: the second hits the unique key. Return the first order.
    if (
      idempotencyKey &&
      err.code === 'ER_DUP_ENTRY' &&
      String(err.sqlMessage).includes('idempotency_key')
    ) {
      const [dupe] = await db.query(
        `SELECT id, order_number, total_amount, payment_method
         FROM orders WHERE idempotency_key = ? AND customers_id = ?`,
        [idempotencyKey, customer.id]
      );
      if (dupe[0]) return { order: dupe[0], reused: true };
    }

    throw err;
  } finally {
    conn.release();
  }
};

const restoreStockForOrder = async (conn, orderId) => {
  const [items] = await conn.query(
    'SELECT variant_id, quantity FROM order_items WHERE order_id = ? ORDER BY variant_id',
    [orderId]
  );
  for (const it of items) {
    await conn.query('UPDATE product_variants SET stock = stock + ? WHERE id = ?', [
      it.quantity,
      it.variant_id,
    ]);
  }
  if (items.length) {
    await conn.query(
      'INSERT INTO stock_movements (variant_id, change_qty, reason, order_id) VALUES ?',
      [items.map((it) => [it.variant_id, it.quantity, 'order_cancelled', orderId])]
    );
  }
};

// Cancels a PENDING order and puts its stock back. Used by customers and by the expiry job.
export const cancelPendingOrder = async ({
  orderId,
  orderNumber,
  customerId,
  reason,
  expiredOnly = false,
}) => {
  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();

    const [rows] = orderId
      ? await conn.query(
          `SELECT id, status, payment_status, (expires_at IS NOT NULL AND expires_at < NOW()) AS expired
           FROM orders WHERE id = ? FOR UPDATE`,
          [orderId]
        )
      : await conn.query(
          `SELECT id, status, payment_status, (expires_at IS NOT NULL AND expires_at < NOW()) AS expired
           FROM orders WHERE order_number = ? AND customers_id = ? FOR UPDATE`,
          [orderNumber, customerId]
        );

    const order = rows[0];
    if (!order) throw new HttpError(404, 'Order not found');
    if (order.status !== 'pending') {
      throw new HttpError(409, 'Only pending orders can be cancelled');
    }
    if (expiredOnly && !(order.payment_status === 'unpaid' && order.expired)) {
      throw new HttpError(409, 'Order has not expired');
    }

    await restoreStockForOrder(conn, order.id);
    await conn.query("UPDATE orders SET status = 'cancelled', cancelled_reason = ? WHERE id = ?", [
      reason,
      order.id,
    ]);

    await conn.commit();
    return order.id;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};
