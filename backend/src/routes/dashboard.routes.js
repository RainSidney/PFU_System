import { Router } from 'express';
import { verifyToken } from '../middleware/auth.js';
import { getDashboard, getSales, getBestSellers } from '../controllers/dashboard.controller.js';
import { getVisitReport } from '../controllers/visits.controller.js';

const router = Router();

router.use(verifyToken);

router.get('/', getDashboard);
router.get('/sales', getSales);
router.get('/best-sellers', getBestSellers);
router.get('/visits', getVisitReport);

export default router;
