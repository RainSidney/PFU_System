import { db } from '../config/db.js';
import { verifyAccessToken } from '../utils/tokens.js';

export const verifyCustomer = async (req, res, next) => {
  const token = req.cookies?.pfu_at;
  if (!token) return res.status(401).json({ message: 'Please log in' });

  try {
    const payload = verifyAccessToken(token);

    const [rows] = await db.query(
      `SELECT id, first_name, last_name, email, phone, email_verified_at, deleted_at
       FROM customers WHERE id = ?`,
      [payload.id]
    );
    const customer = rows[0];

    if (!customer || customer.deleted_at) {
      return res.status(401).json({ message: 'Please log in' });
    }

    req.customer = customer;
    next();
  } catch {
    return res.status(401).json({ message: 'Session expired' });
  }
};
