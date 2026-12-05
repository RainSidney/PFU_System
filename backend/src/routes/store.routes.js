import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { apiLimiter, strictLimiter } from '../middleware/rateLimiter.js';
import { cartValidateSchema, contactSchema } from '../validators/customer.validator.js';
import {
  listProducts,
  getProduct,
  listCategories,
  getFilters,
  getStoreSettings,
  validateCart,
  submitContact,
} from '../controllers/store.controller.js';
import { listProductReviews } from '../controllers/storeReviews.controller.js';

const router = Router();

router.use(apiLimiter);

router.get('/products', listProducts);
router.get('/products/:id', getProduct);
router.get('/products/:id/reviews', listProductReviews);
router.get('/categories', listCategories);
router.get('/filters', getFilters);
router.get('/settings', getStoreSettings);
router.post('/cart/validate', validate(cartValidateSchema), validateCart);
router.post('/contact', strictLimiter, validate(contactSchema), submitContact);

export default router;
