import { db } from '../config/db.js';
import { publicMediaUrl } from '../config/uploads.js';
import { getSettings } from '../services/settings.js';
import { placeOrder, cancelPendingOrder } from '../services/orders.service.js';
import { sendError, HttpError } from '../utils/httpError.js';

const KEY_PATTERN = /^[A-Za-z0-9-]{8,64}$/;

export const createOrder = async (req, res) => {
  try {
    const customer = req.customer;

    if (process.env.REQUIRE_EMAIL_VERIFICATION === 'true' && !customer.email_verified_at) {
      throw new HttpError(403, 'Please verify your email before placing an order', {
        code: 'EMAIL_NOT_VERIFIED',
      });
    }

    const { items, addressId, saveAddress, paymentMethod, note } = req.body;
    let address = req.body.address;

    // A saved address is looked up by id AND owner, so ids from other customers never work
    if (addressId) {
      const [rows] = await db.query(
        `SELECT recipient_name, phone, line1, line2, city, province, postal_code
         FROM customer_addresses WHERE id = ? AND customer_id = ?`,
        [addressId, customer.id]
      );
      if (!rows[0]) throw new HttpError(400, 'That saved address was not found');
      address = rows[0];
    }

    const headerKey = req.get('Idempotency-Key');
    const idempotencyKey = headerKey && KEY_PATTERN.test(headerKey) ? headerKey : null;

    const { order, reused } = await placeOrder({
      customer,
      items,
      address,
      paymentMethod,
      note,
      idempotencyKey,
    });

    if (saveAddress && req.body.address && !addressId && !reused) {
      try {
        const a = req.body.address;
        await db.query(
          `INSERT INTO customer_addresses
             (customer_id, recipient_name, phone, line1, line2, city, province, postal_code)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [customer.id, a.recipient_name, a.phone, a.line1, a.line2 || null, a.city, a.province, a.postal_code]
        );
      } catch (err) {
        console.error('Saving address failed (order was still placed):', err.message);
      }
    }

    res.status(reused ? 200 : 201).json({
      order_number: order.order_number,
      total_amount: Number(order.total_amount),
      payment_method: order.payment_method,
    });
  } catch (err) {
    sendError(res, err, 'createOrder');
  }
};

export const listOrders = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT o.order_number, o.status, o.payment_method, o.payment_status, o.total_amount, o.created_at,
              (SELECT COALESCE(SUM(oi.quantity), 0) FROM order_items oi WHERE oi.order_id = o.id) AS item_count
       FROM orders o
       WHERE o.customers_id = ? AND o.order_number IS NOT NULL
       ORDER BY o.created_at DESC`,
      [req.customer.id]
    );
    res.json(
      rows.map((r) => ({ ...r, total_amount: Number(r.total_amount), item_count: Number(r.item_count) }))
    );
  } catch (err) {
    sendError(res, err, 'listOrders');
  }
};

export const getOrder = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT id, order_number, status, payment_method, payment_status, payment_reference,
              subtotal, shipping_fee, discount_total, total_amount, shipping_name, shipping_phone,
              shipping_address, courier, tracking_number, cancelled_reason, expires_at, paid_at, created_at, notes
       FROM orders WHERE order_number = ? AND customers_id = ?`,
      [req.params.orderNumber, req.customer.id]
    );
    const order = rows[0];
    if (!order) throw new HttpError(404, 'Order not found');

    const [items] = await db.query(
      `SELECT v.product_id, oi.product_name, oi.variant_label, oi.image_url,
              oi.quantity, oi.unit_price, oi.line_total
       FROM order_items oi
       LEFT JOIN product_variants v ON v.id = oi.variant_id
       WHERE oi.order_id = ? ORDER BY oi.id`,
      [order.id]
    );

    const settings = await getSettings();
    const instructions =
      order.payment_method === 'bank_transfer'
        ? settings.bank_instructions
        : order.payment_method === 'ewallet'
        ? settings.ewallet_instructions
        : null;

    const { id, ...safeOrder } = order; // internal id is not sent to the browser
    res.json({
      ...safeOrder,
      subtotal: Number(order.subtotal),
      shipping_fee: Number(order.shipping_fee),
      discount_total: Number(order.discount_total),
      total_amount: Number(order.total_amount),
      items: items.map((i) => ({
        ...i,
        image_url: publicMediaUrl(i.image_url),
        unit_price: Number(i.unit_price),
        line_total: Number(i.line_total),
      })),
      payment_instructions: instructions,
    });
  } catch (err) {
    sendError(res, err, 'getOrder');
  }
};

export const cancelOrder = async (req, res) => {
  try {
    await cancelPendingOrder({
      orderNumber: req.params.orderNumber,
      customerId: req.customer.id,
      reason: 'Cancelled by customer',
    });
    res.json({ message: 'Order cancelled' });
  } catch (err) {
    sendError(res, err, 'cancelOrder');
  }
};

// The customer enters the reference number of their transfer; staff then verify it in the admin app
export const submitPaymentReference = async (req, res) => {
  try {
    const [result] = await db.query(
      `UPDATE orders
       SET payment_reference = ?, payment_status = 'awaiting_verification'
       WHERE order_number = ? AND customers_id = ? AND status = 'pending'
         AND payment_method IN ('bank_transfer', 'ewallet')
         AND payment_status IN ('unpaid', 'awaiting_verification')`,
      [req.body.payment_reference, req.params.orderNumber, req.customer.id]
    );

    if (result.affectedRows === 0) {
      throw new HttpError(409, 'A payment reference cannot be added to this order');
    }

    res.json({ message: 'Thanks! We will verify your payment shortly.' });
  } catch (err) {
    sendError(res, err, 'submitPaymentReference');
  }
};
