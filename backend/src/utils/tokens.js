import jwt from 'jsonwebtoken';
import crypto from 'crypto';

export const REFRESH_DAYS = Number(process.env.CUSTOMER_REFRESH_DAYS) || 30;

export const signAccessToken = (customer) =>
  jwt.sign({ id: customer.id, typ: 'customer' }, process.env.CUSTOMER_JWT_SECRET, {
    expiresIn: '15m',
  });

export const verifyAccessToken = (token) => {
  const payload = jwt.verify(token, process.env.CUSTOMER_JWT_SECRET);
  if (payload.typ !== 'customer') throw new Error('Wrong token type');
  return payload;
};

export const randomToken = () => crypto.randomBytes(32).toString('hex');
export const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const secureCookies = () => {
  if (process.env.COOKIE_SECURE === 'true') return true;
  if (process.env.COOKIE_SECURE === 'false') return false;
  return process.env.NODE_ENV === 'production';
};

const cookieBase = () => ({
  httpOnly: true,
  secure: secureCookies(),
  sameSite: process.env.COOKIE_SAMESITE || 'lax',
});

export const setAuthCookies = (res, accessToken, refreshToken) => {
  res.cookie('pfu_at', accessToken, { ...cookieBase(), path: '/', maxAge: 15 * 60 * 1000 });
  res.cookie('pfu_rt', refreshToken, {
    ...cookieBase(),
    path: '/api/customer/auth',
    maxAge: REFRESH_DAYS * 24 * 60 * 60 * 1000,
  });
};

export const clearAuthCookies = (res) => {
  res.clearCookie('pfu_at', { ...cookieBase(), path: '/' });
  res.clearCookie('pfu_rt', { ...cookieBase(), path: '/api/customer/auth' });
};
