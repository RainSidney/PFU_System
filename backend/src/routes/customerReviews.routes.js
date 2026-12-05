import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { verifyCustomer } from '../middleware/verifyCustomer.js';
import { apiLimiter, checkoutLimiter } from '../middleware/rateLimiter.js';
import { imageUpload } from '../middleware/imageUpload.js';
import { REVIEW_DIR } from '../config/uploadDirs.js';
import { createReviewSchema } from '../validators/review.validator.js';
import { reviewStatus, createReview, deleteMyReview } from '../controllers/storeReviews.controller.js';

// Mounted at /api/customer, ABOVE the main customer router. Every route checks the login itself.
const router = Router();

const reviewPhotos = imageUpload({ dir: REVIEW_DIR, field: 'images', maxFiles: 5 });

router.get('/products/:id/review-status', apiLimiter, verifyCustomer, reviewStatus);
router.post('/products/:id/reviews', checkoutLimiter, verifyCustomer, reviewPhotos, validate(createReviewSchema), createReview);
router.delete('/reviews/:id', apiLimiter, verifyCustomer, deleteMyReview);

export default router;
