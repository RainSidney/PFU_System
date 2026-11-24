import { Router } from 'express';
import { verifyToken } from '../middleware/auth.js';
import { getDashboard } from '../controllers/dashboard.controller.js';

const router = Router();

router.use(verifyToken);
router.get('/', getDashboard);

export default router;
