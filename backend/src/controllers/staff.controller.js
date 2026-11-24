import bcrypt from 'bcrypt';
import { db } from '../config/db.js';

export const listStaff = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT id, first_name, last_name, email, acc_role AS role,
              is_active, created_at, last_login_at
       FROM users
       ORDER BY created_at DESC`
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

export const createStaff = async (req, res) => {
  try {
    const { first_name, last_name, email, password, role } = req.body;
    const passwordHash = await bcrypt.hash(password, 10);

    const [result] = await db.query(
      `INSERT INTO users (first_name, last_name, email, password_hash, acc_role)
       VALUES (?, ?, ?, ?, ?)`,
      [first_name, last_name, email, passwordHash, role]
    );

    res.status(201).json({ message: 'Staff account created', id: result.insertId });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'That email is already in use' });
    }
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

export const updateStaff = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { first_name, last_name, role, is_active } = req.body;

    // Stop an admin from locking themselves out
    if (id === req.user.id && (role !== 'admin' || !is_active)) {
      return res
        .status(400)
        .json({ message: 'You cannot demote or deactivate your own account' });
    }

    const [result] = await db.query(
      `UPDATE users
       SET first_name = ?, last_name = ?, acc_role = ?, is_active = ?
       WHERE id = ?`,
      [first_name, last_name, role, is_active, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({ message: 'Staff account updated' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

export const resetStaffPassword = async (req, res) => {
  try {
    const passwordHash = await bcrypt.hash(req.body.password, 10);

    const [result] = await db.query(
      'UPDATE users SET password_hash = ? WHERE id = ?',
      [passwordHash, req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({ message: 'Password updated' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};
