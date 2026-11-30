import { Router } from 'express';
import { verifyToken, adminOnly } from '../middleware/auth.js';
import { getReport } from '../controllers/reports.controller.js';

const router = Router();

router.use(verifyToken, adminOnly);
router.get('/:type', getReport);

export default router;
