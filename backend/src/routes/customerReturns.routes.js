import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { verifyCustomer } from '../middleware/verifyCustomer.js';
import { apiLimiter, checkoutLimiter } from '../middleware/rateLimiter.js';
import { createReturnSchema } from '../validators/return.validator.js';
import { getOrderReturns, requestReturn, cancelReturn } from '../controllers/customerReturns.controller.js';

// Mounted at /api/customer, ABOVE the main customer router. Every route checks the login itself.
const router = Router();

router.get('/orders/:orderNumber/returns', apiLimiter, verifyCustomer, getOrderReturns);
router.post('/orders/:orderNumber/returns', checkoutLimiter, verifyCustomer, validate(createReturnSchema), requestReturn);
router.post('/returns/:returnNumber/cancel', apiLimiter, verifyCustomer, cancelReturn);

export default router;
