import { Router } from 'express';
import { verifyToken } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { profileSchema, passwordSchema } from '../validators/settings.validator.js';
import {
  getProfile,
  updateProfile,
  changePassword,
} from '../controllers/settings.controller.js';

const router = Router();

router.use(verifyToken);

router.get('/profile', getProfile);
router.put('/profile', validate(profileSchema), updateProfile);
router.put('/password', validate(passwordSchema), changePassword);

export default router;
