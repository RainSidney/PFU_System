import { db } from '../config/db.js';
import {
  signAccessToken,
  randomToken,
  hashToken,
  setAuthCookies,
  REFRESH_DAYS,
} from '../utils/tokens.js';

// Creates a refresh token row (hash only) and sets both auth cookies
export const issueSession = async (res, customerId) => {
  const refresh = randomToken();
  await db.query(
    `INSERT INTO auth_tokens (customer_id, type, token_hash, expires_at)
     VALUES (?, 'refresh', ?, DATE_ADD(NOW(), INTERVAL ? DAY))`,
    [customerId, hashToken(refresh), REFRESH_DAYS]
  );
  setAuthCookies(res, signAccessToken({ id: customerId }), refresh);
};

// For email verification and password reset links. Returns the raw token for the email.
export const createOneTimeToken = async (customerId, type, minutes) => {
  await db.query('DELETE FROM auth_tokens WHERE customer_id = ? AND type = ? AND used_at IS NULL', [
    customerId,
    type,
  ]);
  const raw = randomToken();
  await db.query(
    `INSERT INTO auth_tokens (customer_id, type, token_hash, expires_at)
     VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))`,
    [customerId, type, hashToken(raw), minutes]
  );
  return raw;
};

export const revokeRefreshTokens = (customerId) =>
  db.query("DELETE FROM auth_tokens WHERE customer_id = ? AND type = 'refresh'", [customerId]);
