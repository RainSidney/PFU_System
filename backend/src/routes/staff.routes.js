import { Router } from 'express';
import { verifyToken, adminOnly } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createStaffSchema,
  updateStaffSchema,
  resetPasswordSchema,
} from '../validators/staff.validator.js';
import {
  listStaff,
  createStaff,
  updateStaff,
  resetStaffPassword,
} from '../controllers/staff.controller.js';

const router = Router();

router.use(verifyToken, adminOnly);

router.get('/', listStaff);
router.post('/', validate(createStaffSchema), createStaff);
router.put('/:id', validate(updateStaffSchema), updateStaff);
router.patch('/:id/password', validate(resetPasswordSchema), resetStaffPassword);

export default router;
