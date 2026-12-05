import { Router } from 'express';
import { verifyToken } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { returnActionSchema } from '../validators/return.validator.js';
import { listReturns, getReturn, updateReturn, sendReturnImage } from '../controllers/returns.controller.js';

// Staff and admin
const router = Router();

router.use(verifyToken);

router.get('/', listReturns);
router.get('/:id', getReturn);
router.get('/:id/images/:imageId/file', sendReturnImage);
router.patch('/:id/status', validate(returnActionSchema), updateReturn);

export default router;
