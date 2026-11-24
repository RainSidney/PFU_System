import { Router } from 'express';
import { verifyToken } from '../middleware/auth.js';
import { listCustomers } from '../controllers/customers.controller.js';

const router = Router();

router.use(verifyToken);
router.get('/', listCustomers);

export default router;
