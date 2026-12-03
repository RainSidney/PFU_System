import { Router } from 'express';
import { verifyToken } from '../middleware/auth.js';
import { getOrders, getOrdersByID, updateOrderStatus, updateOrderPayment } from '../controllers/orders.controller.js';
import { validate } from '../middleware/validate.js';
import { statusSchema, paymentSchema } from '../validators/order.validator.js';

const router = Router();

router.use(verifyToken);

router.get('/', getOrders);
router.get('/:id', getOrdersByID);
router.patch('/:id/status', validate(statusSchema), updateOrderStatus);
router.patch('/:id/payment', validate(paymentSchema), updateOrderPayment);

export default router;
