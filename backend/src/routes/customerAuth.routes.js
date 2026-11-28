import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { verifyCustomer } from '../middleware/verifyCustomer.js';
import { authLimiter, strictLimiter } from '../middleware/rateLimiter.js';
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  tokenSchema,
} from '../validators/customer.validator.js';
import {
  register,
  login,
  refresh,
  logout,
  me,
  verifyEmail,
  resendVerification,
  forgotPassword,
  resetPassword,
} from '../controllers/customerAuth.controller.js';

const router = Router();

router.post('/register', authLimiter, validate(registerSchema), register);
router.post('/login', authLimiter, validate(loginSchema), login);
router.post('/refresh', authLimiter, refresh);
router.post('/logout', logout);
router.get('/me', verifyCustomer, me);
router.post('/verify-email', authLimiter, validate(tokenSchema), verifyEmail);
router.post('/resend-verification', strictLimiter, verifyCustomer, resendVerification);
router.post('/forgot-password', strictLimiter, validate(forgotPasswordSchema), forgotPassword);
router.post('/reset-password', authLimiter, validate(resetPasswordSchema), resetPassword);

export default router;
