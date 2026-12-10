import rateLimit from 'express-rate-limit';

const make = (minutes, limit, message) =>
  rateLimit({
    windowMs: minutes * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message },
  });

// General protection for the public API
export const apiLimiter = make(1, 300, 'Too many requests. Please slow down.');

// Login, register, refresh, reset
export const authLimiter = make(15, 30, 'Too many attempts. Please try again in a few minutes.');

// Forgot password, resend verification, contact form
export const strictLimiter = make(60, 8, 'Too many requests. Please try again later.');

// Placing orders
export const checkoutLimiter = make(60, 30, 'Too many order attempts. Please try again later.');

// Recording storefront visits (one POST per visit, deduplicated server-side)
export const visitsLimiter = make(1, 60, 'Too many requests. Please try again later.');
