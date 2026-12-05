import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { verifyCustomer } from '../middleware/verifyCustomer.js';
import { apiLimiter, checkoutLimiter } from '../middleware/rateLimiter.js';
import { imageUpload } from '../middleware/imageUpload.js';
import { RETURN_DIR } from '../config/uploadDirs.js';
import { createReturnSchema } from '../validators/return.validator.js';
import { getOrderReturns, requestReturn, cancelReturn } from '../controllers/customerReturns.controller.js';

// Mounted at /api/customer, ABOVE the main customer router. Every route checks the login itself.
const router = Router();

const returnPhotos = imageUpload({ dir: RETURN_DIR, field: 'photos', maxFiles: 5 });

// The form is sent as multipart (so it can carry photos): the item list arrives as JSON text
const parseItems = (req, res, next) => {
  if (typeof req.body?.items === 'string') {
    try {
      req.body.items = JSON.parse(req.body.items);
    } catch {
      return res.status(400).json({ message: 'The selected items could not be read' });
    }
  }
  next();
};

router.get('/orders/:orderNumber/returns', apiLimiter, verifyCustomer, getOrderReturns);
router.post(
  '/orders/:orderNumber/returns',
  checkoutLimiter,
  verifyCustomer,
  returnPhotos,
  parseItems,
  validate(createReturnSchema),
  requestReturn
);
router.post('/returns/:returnNumber/cancel', apiLimiter, verifyCustomer, cancelReturn);

export default router;
