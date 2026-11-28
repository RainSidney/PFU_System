import bcrypt from 'bcrypt';
import { db } from '../config/db.js';
import { hashToken, clearAuthCookies } from '../utils/tokens.js';
import { publicCustomer } from '../utils/customer.js';
import { sendError } from '../utils/httpError.js';
import {
  issueSession,
  createOneTimeToken,
  revokeRefreshTokens,
} from '../services/session.js';
import { sendVerificationEmail, sendPasswordResetEmail } from '../services/email.js';

// Compared against when the email is unknown, so response time does not reveal whether it exists
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

const COLUMNS = 'id, first_name, last_name, email, phone, password_hash, email_verified_at, deleted_at';

export const register = async (req, res) => {
  try {
    const { first_name, last_name, email, phone, password } = req.body;

    // Hash first so new and existing emails take the same time
    const hash = await bcrypt.hash(password, 12);

    const [existing] = await db.query('SELECT id FROM customers WHERE email = ?', [email]);

    if (existing[0]) {
      // Deliberately silent: the response must not reveal that this email is registered
      console.log(`[register] ignored, email already registered: ${email}`);
    } else {
      const [result] = await db.query(
        `INSERT INTO customers (first_name, last_name, email, phone, password_hash)
         VALUES (?, ?, ?, ?, ?)`,
        [first_name, last_name, email, phone || null, hash]
      );
      const token = await createOneTimeToken(result.insertId, 'email_verify', 24 * 60);
      sendVerificationEmail({ first_name, email }, token);
    }

    res.status(201).json({
      message: 'Thanks! Check your email to verify your account, then log in.',
    });
  } catch (err) {
    sendError(res, err, 'register');
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const [rows] = await db.query(`SELECT ${COLUMNS} FROM customers WHERE email = ?`, [email]);
    const customer = rows[0];

    const matches = await bcrypt.compare(password, customer?.password_hash || DUMMY_HASH);

    // 401 with one message for every failure
    if (!customer || !customer.password_hash || customer.deleted_at || !matches) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    await db.query('UPDATE customers SET last_login_at = NOW() WHERE id = ?', [customer.id]);
    await issueSession(res, customer.id);

    res.json({ customer: publicCustomer(customer) });
  } catch (err) {
    sendError(res, err, 'login');
  }
};

// Exchanges the refresh cookie for a fresh pair. The old refresh token is single-use.
export const refresh = async (req, res) => {
  try {
    const raw = req.cookies?.pfu_rt;
    if (!raw) return res.status(401).json({ message: 'Please log in' });

    const [rows] = await db.query(
      `SELECT id, customer_id, used_at,
              (expires_at < NOW()) AS expired,
              TIMESTAMPDIFF(SECOND, used_at, NOW()) AS used_ago
       FROM auth_tokens WHERE type = 'refresh' AND token_hash = ?`,
      [hashToken(raw)]
    );
    const token = rows[0];

    if (!token || token.expired) {
      clearAuthCookies(res);
      return res.status(401).json({ message: 'Please log in' });
    }

    // A token used more than 10 seconds ago and shown again means it was stolen or replayed: end every session
    if (token.used_at && token.used_ago > 10) {
      await revokeRefreshTokens(token.customer_id);
      clearAuthCookies(res);
      return res.status(401).json({ message: 'Please log in' });
    }

    if (!token.used_at) {
      await db.query('UPDATE auth_tokens SET used_at = NOW() WHERE id = ?', [token.id]);
    }

    const [customers] = await db.query(`SELECT ${COLUMNS} FROM customers WHERE id = ?`, [
      token.customer_id,
    ]);
    const customer = customers[0];
    if (!customer || customer.deleted_at) {
      clearAuthCookies(res);
      return res.status(401).json({ message: 'Please log in' });
    }

    await issueSession(res, customer.id);
    res.json({ customer: publicCustomer(customer) });
  } catch (err) {
    sendError(res, err, 'refresh');
  }
};

export const logout = async (req, res) => {
  try {
    const raw = req.cookies?.pfu_rt;
    if (raw) {
      await db.query("DELETE FROM auth_tokens WHERE type = 'refresh' AND token_hash = ?", [
        hashToken(raw),
      ]);
    }
    clearAuthCookies(res);
    res.json({ message: 'Logged out' });
  } catch (err) {
    sendError(res, err, 'logout');
  }
};

export const me = (req, res) => {
  res.json({ customer: publicCustomer(req.customer) });
};

export const verifyEmail = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT id, customer_id FROM auth_tokens
       WHERE type = 'email_verify' AND token_hash = ? AND used_at IS NULL AND expires_at > NOW()`,
      [hashToken(req.body.token)]
    );
    if (!rows[0]) {
      return res.status(400).json({ message: 'This verification link is invalid or has expired' });
    }

    await db.query(
      'UPDATE customers SET email_verified_at = COALESCE(email_verified_at, NOW()) WHERE id = ?',
      [rows[0].customer_id]
    );
    await db.query('UPDATE auth_tokens SET used_at = NOW() WHERE id = ?', [rows[0].id]);

    res.json({ message: 'Email verified. Thank you!' });
  } catch (err) {
    sendError(res, err, 'verifyEmail');
  }
};

export const resendVerification = async (req, res) => {
  try {
    if (req.customer.email_verified_at) {
      return res.json({ message: 'Your email is already verified' });
    }
    const token = await createOneTimeToken(req.customer.id, 'email_verify', 24 * 60);
    sendVerificationEmail(req.customer, token);
    res.json({ message: 'Verification email sent. Please check your inbox.' });
  } catch (err) {
    sendError(res, err, 'resendVerification');
  }
};

export const forgotPassword = async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT id, first_name, email FROM customers WHERE email = ? AND deleted_at IS NULL',
      [req.body.email]
    );

    if (rows[0]) {
      const token = await createOneTimeToken(rows[0].id, 'password_reset', 60);
      sendPasswordResetEmail(rows[0], token);
    }

    // Same answer whether or not the email exists
    res.json({ message: 'If that email has an account, we sent a link to reset the password.' });
  } catch (err) {
    sendError(res, err, 'forgotPassword');
  }
};

export const resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;

    const [rows] = await db.query(
      `SELECT id, customer_id FROM auth_tokens
       WHERE type = 'password_reset' AND token_hash = ? AND used_at IS NULL AND expires_at > NOW()`,
      [hashToken(token)]
    );
    if (!rows[0]) {
      return res.status(400).json({ message: 'This reset link is invalid or has expired' });
    }

    const hash = await bcrypt.hash(password, 12);

    // Receiving the email also proves the address is theirs, so it counts as verification
    await db.query(
      'UPDATE customers SET password_hash = ?, email_verified_at = COALESCE(email_verified_at, NOW()) WHERE id = ?',
      [hash, rows[0].customer_id]
    );
    await db.query('UPDATE auth_tokens SET used_at = NOW() WHERE id = ?', [rows[0].id]);
    await revokeRefreshTokens(rows[0].customer_id); // log out every device

    res.json({ message: 'Password updated. You can log in now.' });
  } catch (err) {
    sendError(res, err, 'resetPassword');
  }
};
