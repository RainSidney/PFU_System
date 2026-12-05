import { db } from '../config/db.js';
import path from 'path';
import { sendMail } from '../services/email.js';
import { RETURN_DIR } from '../config/uploadDirs.js';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const STATUSES = ['requested', 'approved', 'received', 'completed', 'rejected', 'cancelled'];
const REASONS = ['damaged', 'wrong_item', 'wrong_size', 'not_as_described', 'other'];

const cents = (v) => Math.round(Number(v) * 100);

// ---------- GET /api/returns?status=&reason=&q=&from=&to= ----------
export const listReturns = async (req, res) => {
  try {
    const q = req.query;
    const where = ['1 = 1'];
    const params = [];

    if (STATUSES.includes(q.status)) {
      where.push('r.status = ?');
      params.push(q.status);
    }
    if (REASONS.includes(q.reason)) {
      where.push('r.reason = ?');
      params.push(q.reason);
    }
    const text = String(q.q || '').trim().slice(0, 80);
    if (text) {
      where.push(
        `(r.return_number LIKE ? OR o.order_number LIKE ? OR CONCAT(c.first_name, ' ', c.last_name) LIKE ? OR c.email LIKE ?)`
      );
      params.push(`%${text}%`, `%${text}%`, `%${text}%`, `%${text}%`);
    }
    if (DATE.test(q.from || '')) {
      where.push('r.created_at >= ?');
      params.push(`${q.from} 00:00:00`);
    }
    if (DATE.test(q.to || '')) {
      where.push('r.created_at < DATE_ADD(?, INTERVAL 1 DAY)');
      params.push(q.to);
    }

    const [rows] = await db.query(
      `SELECT r.id, r.return_number, r.status, r.reason, r.resolution, r.refund_amount, r.created_at,
              o.id AS order_id, COALESCE(o.order_number, CONCAT('#', o.id)) AS order_ref,
              CONCAT(c.first_name, ' ', c.last_name) AS customer_name,
              COALESCE(SUM(ri.quantity), 0) AS item_count
       FROM order_returns r
       JOIN orders o ON o.id = r.order_id
       JOIN customers c ON c.id = r.customer_id
       LEFT JOIN order_return_items ri ON ri.return_id = r.id
       WHERE ${where.join(' AND ')}
       GROUP BY r.id, o.id, o.order_number, c.first_name, c.last_name
       ORDER BY r.created_at DESC, r.id DESC
       LIMIT 500`,
      params
    );

    res.json(rows.map((r) => ({ ...r, item_count: Number(r.item_count), refund_amount: Number(r.refund_amount) })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ---------- GET /api/returns/:id ----------
export const getReturn = async (req, res) => {
  try {
    const id = Number(req.params.id);

    const [rows] = await db.query(
      `SELECT r.*,
              o.id AS order_pk, o.order_number, o.status AS order_status, o.payment_method, o.payment_status,
              o.total_amount, o.refunded_amount, o.shipping_fee,
              CONCAT(c.first_name, ' ', c.last_name) AS customer_name,
              c.email AS customer_email, c.phone AS customer_phone,
              CONCAT_WS(' ', u.first_name, u.last_name) AS handled_by_name
       FROM order_returns r
       JOIN orders o ON o.id = r.order_id
       JOIN customers c ON c.id = r.customer_id
       LEFT JOIN users u ON u.id = r.handled_by
       WHERE r.id = ?`,
      [id]
    );
    const r = rows[0];
    if (!r) return res.status(404).json({ message: 'Return not found' });

    const [items] = await db.query(
      `SELECT ri.id, ri.quantity, ri.disposition, oi.unit_price, v.sku,
              COALESCE(oi.product_name, p.product_name) AS product_name,
              COALESCE(oi.variant_label, CONCAT(v.size, ' / ', v.color)) AS variant_label
       FROM order_return_items ri
       JOIN order_items oi ON oi.id = ri.order_item_id
       JOIN product_variants v ON v.id = ri.variant_id
       JOIN products p ON p.id = v.product_id
       WHERE ri.return_id = ?
       ORDER BY ri.id`,
      [id]
    );

    const [images] = await db.query('SELECT id FROM order_return_images WHERE return_id = ? ORDER BY id', [id]);

    const itemsValue = items.reduce((sum, i) => sum + cents(i.unit_price) * Number(i.quantity), 0) / 100;
    const remaining = (cents(r.total_amount) - cents(r.refunded_amount)) / 100;

    res.json({
      id: r.id,
      return_number: r.return_number,
      status: r.status,
      reason: r.reason,
      details: r.details,
      resolution: r.resolution,
      staff_note: r.staff_note,
      refund_amount: Number(r.refund_amount),
      refunded_at: r.refunded_at,
      created_at: r.created_at,
      handled_by_name: r.handled_by_name,
      order: {
        id: r.order_pk,
        order_number: r.order_number,
        status: r.order_status,
        payment_method: r.payment_method,
        payment_status: r.payment_status,
        total_amount: Number(r.total_amount),
        refunded_amount: Number(r.refunded_amount),
        shipping_fee: Number(r.shipping_fee),
      },
      customer: { name: r.customer_name, email: r.customer_email, phone: r.customer_phone },
      items: items.map((i) => ({ ...i, quantity: Number(i.quantity), unit_price: Number(i.unit_price) })),
      images: images.map((i) => ({ id: i.id, path: `/returns/${id}/images/${i.id}/file` })),
      items_value: itemsValue,
      refundable_remaining: remaining,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ---------- PATCH /api/returns/:id/status ----------
// approve -> receive (choose restock or discard per item) -> complete (refund or replacement). reject is possible before receiving.
export const updateReturn = async (req, res) => {
  const body = req.body;
  const id = Number(req.params.id);
  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();

    const [rows] = await conn.query(
      `SELECT r.id, r.return_number, r.status, r.order_id, r.reason,
              o.order_number, o.total_amount, o.refunded_amount, o.payment_status,
              c.email AS customer_email, c.first_name AS customer_first_name
       FROM order_returns r
       JOIN orders o ON o.id = r.order_id
       JOIN customers c ON c.id = r.customer_id
       WHERE r.id = ? FOR UPDATE`,
      [id]
    );
    const ret = rows[0];
    if (!ret) {
      await conn.rollback();
      return res.status(404).json({ message: 'Return not found' });
    }

    const fail = async (status, message) => {
      await conn.rollback();
      return res.status(status).json({ message });
    };

    let emailSubject = '';
    let emailText = '';

    if (body.action === 'approve') {
      if (ret.status !== 'requested') return fail(409, 'Only a new request can be approved');
      await conn.query(
        "UPDATE order_returns SET status = 'approved', staff_note = COALESCE(NULLIF(?, ''), staff_note), handled_by = ? WHERE id = ?",
        [body.note || '', req.user.id, id]
      );
      emailSubject = `Return ${ret.return_number} approved`;
      emailText = `Good news: your return ${ret.return_number} was approved. Open your order to see how to send the item back.${body.note ? `\n\nNote from the shop: ${body.note}` : ''}`;
    } else if (body.action === 'reject') {
      if (!['requested', 'approved'].includes(ret.status)) {
        return fail(409, 'This return can no longer be rejected');
      }
      await conn.query("UPDATE order_returns SET status = 'rejected', staff_note = ?, handled_by = ? WHERE id = ?", [
        body.note,
        req.user.id,
        id,
      ]);
      emailSubject = `Return ${ret.return_number} was not approved`;
      emailText = `We could not approve your return ${ret.return_number}.\n\nReason: ${body.note}`;
    } else if (body.action === 'receive') {
      if (ret.status !== 'approved') return fail(409, 'Only an approved return can be marked as received');

      const [items] = await conn.query(
        'SELECT id, variant_id, quantity FROM order_return_items WHERE return_id = ? ORDER BY variant_id, id',
        [id]
      );
      const chosen = new Map(body.dispositions.map((d) => [d.returnItemId, d.disposition]));
      if (chosen.size !== items.length || !items.every((i) => chosen.has(i.id))) {
        return fail(400, 'Choose restock or discard for every returned item');
      }

      for (const item of items) {
        const disposition = chosen.get(item.id);
        await conn.query('UPDATE order_return_items SET disposition = ? WHERE id = ?', [disposition, item.id]);

        if (disposition === 'restock') {
          await conn.query('UPDATE product_variants SET stock = stock + ? WHERE id = ?', [item.quantity, item.variant_id]);
          await conn.query(
            "INSERT INTO stock_movements (variant_id, change_qty, reason, order_id, user_id) VALUES (?, ?, 'return_restock', ?, ?)",
            [item.variant_id, item.quantity, ret.order_id, req.user.id]
          );
        }
      }

      await conn.query(
        "UPDATE order_returns SET status = 'received', staff_note = COALESCE(NULLIF(?, ''), staff_note), handled_by = ? WHERE id = ?",
        [body.note || '', req.user.id, id]
      );
      emailSubject = `We received your return ${ret.return_number}`;
      emailText = 'We received your parcel and will finish your return shortly.';
    } else {
      // complete
      if (ret.status !== 'received') return fail(409, 'Mark the parcel as received before completing the return');

      let amountCents = 0;
      if (body.resolution === 'refund') {
        amountCents = cents(body.amount || 0);
        const remainingCents = cents(ret.total_amount) - cents(ret.refunded_amount);

        if (!['paid', 'partially_refunded'].includes(ret.payment_status)) {
          return fail(409, 'No payment was received for this order, so there is nothing to refund');
        }
        if (amountCents <= 0) return fail(400, 'Enter the amount to refund');
        if (amountCents > remainingCents) {
          return fail(409, `You can refund at most ${(remainingCents / 100).toFixed(2)} for this order`);
        }

        const newRefunded = cents(ret.refunded_amount) + amountCents;
        const fully = newRefunded >= cents(ret.total_amount);

        await conn.query(
          "UPDATE orders SET refunded_amount = ?, payment_status = ? WHERE id = ?",
          [newRefunded / 100, fully ? 'refunded' : 'partially_refunded', ret.order_id]
        );
      }

      await conn.query(
        `UPDATE order_returns
         SET status = 'completed', resolution = ?, refund_amount = ?,
             refunded_at = CASE WHEN ? > 0 THEN NOW() ELSE refunded_at END,
             staff_note = COALESCE(NULLIF(?, ''), staff_note), handled_by = ?
         WHERE id = ?`,
        [body.resolution, amountCents / 100, amountCents, body.note || '', req.user.id, id]
      );

      emailSubject = `Return ${ret.return_number} completed`;
      emailText =
        body.resolution === 'refund'
          ? `Your return ${ret.return_number} is complete. We refunded ${(amountCents / 100).toFixed(2)}.`
          : `Your return ${ret.return_number} is complete. We will send you a replacement.`;
      if (body.note) emailText += `\n\nNote from the shop: ${body.note}`;
    }

    await conn.commit();

    sendMail({ to: ret.customer_email, subject: emailSubject, text: `Hi ${ret.customer_first_name},\n\n${emailText}` });

    res.json({ message: 'Return updated' });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  } finally {
    conn.release();
  }
};

// ---------- GET /api/returns/:id/images/:imageId/file  (staff and admin) ----------
// The photos are not in a public folder: this is the only way to open them.
export const sendReturnImage = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT filename FROM order_return_images WHERE id = ? AND return_id = ?', [
      Number(req.params.imageId),
      Number(req.params.id),
    ]);
    if (!rows[0]) return res.status(404).json({ message: 'Photo not found' });

    res.set('Cache-Control', 'private, max-age=3600');
    res.sendFile(path.join(RETURN_DIR, path.basename(rows[0].filename)), (err) => {
      if (err && !res.headersSent) res.status(404).json({ message: 'The photo file is missing' });
    });
  } catch (err) {
    console.error(err);
    if (!res.headersSent) res.status(500).json({ message: 'Server error' });
  }
};
