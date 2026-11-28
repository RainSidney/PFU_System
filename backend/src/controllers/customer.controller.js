import bcrypt from 'bcrypt';
import { db } from '../config/db.js';
import { publicCustomer } from '../utils/customer.js';
import { sendError, HttpError } from '../utils/httpError.js';
import { issueSession, revokeRefreshTokens } from '../services/session.js';

export const updateProfile = async (req, res) => {
  try {
    const { first_name, last_name, phone } = req.body;
    await db.query('UPDATE customers SET first_name = ?, last_name = ?, phone = ? WHERE id = ?', [
      first_name,
      last_name,
      phone || null,
      req.customer.id,
    ]);
    res.json({
      customer: publicCustomer({ ...req.customer, first_name, last_name, phone: phone || null }),
    });
  } catch (err) {
    sendError(res, err, 'updateProfile');
  }
};

export const changePassword = async (req, res) => {
  try {
    const { current_password, new_password } = req.body;

    const [rows] = await db.query('SELECT password_hash FROM customers WHERE id = ?', [
      req.customer.id,
    ]);
    const matches = rows[0]?.password_hash
      ? await bcrypt.compare(current_password, rows[0].password_hash)
      : false;

    // 400, not 401: a 401 would make the browser think the session expired
    if (!matches) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    const hash = await bcrypt.hash(new_password, 12);
    await db.query('UPDATE customers SET password_hash = ? WHERE id = ?', [hash, req.customer.id]);

    // Sign out every other device, keep this one signed in
    await revokeRefreshTokens(req.customer.id);
    await issueSession(res, req.customer.id);

    res.json({ message: 'Password changed' });
  } catch (err) {
    sendError(res, err, 'changePassword');
  }
};

const ADDRESS_COLUMNS =
  'id, label, recipient_name, phone, line1, line2, city, province, postal_code, is_default';

export const listAddresses = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT ${ADDRESS_COLUMNS} FROM customer_addresses
       WHERE customer_id = ? ORDER BY is_default DESC, id DESC`,
      [req.customer.id]
    );
    res.json(rows.map((r) => ({ ...r, is_default: Boolean(r.is_default) })));
  } catch (err) {
    sendError(res, err, 'listAddresses');
  }
};

export const createAddress = async (req, res) => {
  const conn = await db.getConnection();
  try {
    const a = req.body;
    await conn.beginTransaction();

    const [[{ total }]] = await conn.query(
      'SELECT COUNT(*) AS total FROM customer_addresses WHERE customer_id = ?',
      [req.customer.id]
    );
    const makeDefault = a.is_default || Number(total) === 0;

    if (makeDefault) {
      await conn.query('UPDATE customer_addresses SET is_default = 0 WHERE customer_id = ?', [
        req.customer.id,
      ]);
    }

    const [result] = await conn.query(
      `INSERT INTO customer_addresses
         (customer_id, label, recipient_name, phone, line1, line2, city, province, postal_code, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.customer.id,
        a.label || null,
        a.recipient_name,
        a.phone,
        a.line1,
        a.line2 || null,
        a.city,
        a.province,
        a.postal_code,
        makeDefault,
      ]
    );

    await conn.commit();
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    await conn.rollback();
    sendError(res, err, 'createAddress');
  } finally {
    conn.release();
  }
};

export const updateAddress = async (req, res) => {
  const conn = await db.getConnection();
  try {
    const a = req.body;
    const id = Number(req.params.id);
    await conn.beginTransaction();

    if (a.is_default) {
      await conn.query('UPDATE customer_addresses SET is_default = 0 WHERE customer_id = ?', [
        req.customer.id,
      ]);
    }

    // "AND customer_id = ?" is what stops one customer editing another's address
    const [result] = await conn.query(
      `UPDATE customer_addresses
       SET label = ?, recipient_name = ?, phone = ?, line1 = ?, line2 = ?, city = ?, province = ?,
           postal_code = ?, is_default = COALESCE(?, is_default)
       WHERE id = ? AND customer_id = ?`,
      [
        a.label || null,
        a.recipient_name,
        a.phone,
        a.line1,
        a.line2 || null,
        a.city,
        a.province,
        a.postal_code,
        a.is_default ?? null,
        id,
        req.customer.id,
      ]
    );

    if (result.affectedRows === 0) throw new HttpError(404, 'Address not found');

    await conn.commit();
    res.json({ message: 'Address updated' });
  } catch (err) {
    await conn.rollback();
    sendError(res, err, 'updateAddress');
  } finally {
    conn.release();
  }
};

export const deleteAddress = async (req, res) => {
  try {
    const [result] = await db.query('DELETE FROM customer_addresses WHERE id = ? AND customer_id = ?', [
      Number(req.params.id),
      req.customer.id,
    ]);
    if (result.affectedRows === 0) throw new HttpError(404, 'Address not found');
    res.json({ message: 'Address deleted' });
  } catch (err) {
    sendError(res, err, 'deleteAddress');
  }
};
