import { Router } from 'express';
import { getOrderById, getOrders, updateOrderStatus } from '../controllers/order.controller.js';
import { authorize, protect } from '../middleware/auth.middleware.js';

const router = Router();

router.use(protect);

router.get('/', getOrders);
router.get('/:id', getOrderById);
router.patch('/:id/status', authorize('admin'), updateOrderStatus);

export default router;
