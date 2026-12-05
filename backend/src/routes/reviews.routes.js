import { Router } from 'express';
import { verifyToken, adminOnly } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { moderationSchema } from '../validators/review.validator.js';
import { listReviews, moderateReview, deleteReview } from '../controllers/reviewsAdmin.controller.js';

// Staff can hide or show a review. Only an admin can delete one.
const router = Router();

router.use(verifyToken);

router.get('/', listReviews);
router.patch('/:id', validate(moderationSchema), moderateReview);
router.delete('/:id', adminOnly, deleteReview);

export default router;
