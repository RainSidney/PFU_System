import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { verifyCustomer } from '../middleware/verifyCustomer.js';
import { apiLimiter, checkoutLimiter } from '../middleware/rateLimiter.js';
import {
  profileSchema,
  changePasswordSchema,
  addressSchema,
  checkoutSchema,
  paymentReferenceSchema,
} from '../validators/customer.validator.js';
import {
  updateProfile,
  changePassword,
  listAddresses,
  createAddress,
  updateAddress,
  deleteAddress,
} from '../controllers/customer.controller.js';
import {
  createOrder,
  listOrders,
  getOrder,
  cancelOrder,
  submitPaymentReference,
} from '../controllers/customerOrders.controller.js';

const router = Router();

router.use(apiLimiter, verifyCustomer);

router.put('/profile', validate(profileSchema), updateProfile);
router.put('/password', validate(changePasswordSchema), changePassword);

router.get('/addresses', listAddresses);
router.post('/addresses', validate(addressSchema), createAddress);
router.put('/addresses/:id', validate(addressSchema), updateAddress);
router.delete('/addresses/:id', deleteAddress);

router.post('/orders', checkoutLimiter, validate(checkoutSchema), createOrder);
router.get('/orders', listOrders);
router.get('/orders/:orderNumber', getOrder);
router.post('/orders/:orderNumber/cancel', cancelOrder);
router.post(
  '/orders/:orderNumber/payment-reference',
  validate(paymentReferenceSchema),
  submitPaymentReference
);

export default router;
