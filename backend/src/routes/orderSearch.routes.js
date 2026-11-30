import { Router } from 'express';
import { searchOrders } from '../controllers/orderSearch.controller.js';

// Mounted at /api/orders/search (BEFORE /api/orders), already behind verifyToken
const router = Router();

router.get('/', searchOrders);

export default router;
