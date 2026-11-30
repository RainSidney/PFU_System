import { Router } from 'express';
import { verifyToken } from '../middleware/auth.js';
import { getDashboard, getSales, getBestSellers } from '../controllers/dashboard.controller.js';

const router = Router();

router.use(verifyToken);

router.get('/', getDashboard);
router.get('/sales', getSales);
router.get('/best-sellers', getBestSellers);

export default router;
