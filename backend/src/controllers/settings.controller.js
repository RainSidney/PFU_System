import bcrypt from 'bcrypt';
import { db } from '../config/db.js';

export const getProfile = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT id, first_name, last_name, email, acc_role AS role, last_login_at
       FROM users WHERE id = ?`,
      [req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ message: 'User not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

export const updateProfile = async (req, res) => {
  try {
    const { first_name, last_name } = req.body;
    await db.query('UPDATE users SET first_name = ?, last_name = ? WHERE id = ?', [
      first_name,
      last_name,
      req.user.id,
    ]);
    res.json({ message: 'Profile updated', first_name, last_name });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

export const changePassword = async (req, res) => {
  try {
    const { current_password, new_password } = req.body;

    const [rows] = await db.query('SELECT password_hash FROM users WHERE id = ?', [
      req.user.id,
    ]);
    if (!rows[0]) return res.status(404).json({ message: 'User not found' });

    const matches = await bcrypt.compare(current_password, rows[0].password_hash);

    // 400, not 401: the frontend logs people out on any 401
    if (!matches) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    const newHash = await bcrypt.hash(new_password, 10);
    await db.query('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, req.user.id]);

    res.json({ message: 'Password changed' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};
