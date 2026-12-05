import { db } from '../config/db.js';
import { sendError } from '../utils/httpError.js';
import { loadOrderReturnInfo, createReturn, cancelReturnByCustomer } from '../services/returns.service.js';

// GET /api/customer/orders/:orderNumber/returns
// Can this order be returned, what can be returned, and what return requests exist already?
export const getOrderReturns = async (req, res) => {
  try {
    const info = await loadOrderReturnInfo(db, req.params.orderNumber, req.customer.id);

    const [returns] = await db.query(
      `SELECT id, return_number, status, reason, details, resolution, staff_note, refund_amount, created_at,
              (SELECT COUNT(*) FROM order_return_images x WHERE x.return_id = order_returns.id) AS photo_count
       FROM order_returns WHERE order_id = ? ORDER BY id DESC`,
      [info.order.id]
    );

    let itemsByReturn = {};
    if (returns.length > 0) {
      const [rows] = await db.query(
        `SELECT ri.return_id, ri.quantity,
                COALESCE(oi.product_name, p.product_name) AS product_name,
                COALESCE(oi.variant_label, CONCAT(v.size, ' / ', v.color)) AS variant_label
         FROM order_return_items ri
         JOIN order_items oi ON oi.id = ri.order_item_id
         JOIN product_variants v ON v.id = ri.variant_id
         JOIN products p ON p.id = v.product_id
         WHERE ri.return_id IN (?)
         ORDER BY ri.id`,
        [returns.map((r) => r.id)]
      );
      itemsByReturn = rows.reduce((acc, r) => {
        (acc[r.return_id] ||= []).push({
          product_name: r.product_name,
          variant_label: r.variant_label,
          quantity: Number(r.quantity),
        });
        return acc;
      }, {});
    }

    res.json({
      eligible: info.eligible,
      reason: info.reason,
      window_days: info.days,
      window_ends: info.order.window_ends,
      items: info.items.map(({ variant_id, ...item }) => item),
      instructions: info.settings.return_instructions || '',
      returns: returns.map((r) => ({
        ...r,
        refund_amount: Number(r.refund_amount),
        photo_count: Number(r.photo_count),
        items: itemsByReturn[r.id] || [],
      })),
    });
  } catch (err) {
    sendError(res, err, 'getOrderReturns');
  }
};

// POST /api/customer/orders/:orderNumber/returns
export const requestReturn = async (req, res) => {
  try {
    const { reason, details, items } = req.body;
    const { returnNumber } = await createReturn({
      customer: req.customer,
      orderNumber: req.params.orderNumber,
      reason,
      details,
      items,
      files: req.files || [],
    });
    res.status(201).json({ return_number: returnNumber, message: 'Your return request was sent' });
  } catch (err) {
    sendError(res, err, 'requestReturn');
  }
};

// POST /api/customer/returns/:returnNumber/cancel
export const cancelReturn = async (req, res) => {
  try {
    await cancelReturnByCustomer({ returnNumber: req.params.returnNumber, customerId: req.customer.id });
    res.json({ message: 'Return request cancelled' });
  } catch (err) {
    sendError(res, err, 'cancelReturn');
  }
};
