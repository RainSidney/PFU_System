import { Router } from 'express';
import { verifyToken, adminOnly } from '../middleware/auth.js';
import { listActivity, orderHistory, returnHistory } from '../controllers/activity.controller.js';

const router = Router();

router.use(verifyToken);

router.get('/order/:id', orderHistory); // staff and admin
router.get('/return/:id', returnHistory); // staff and admin
router.get('/', adminOnly, listActivity); // admin only

export default router;
