import { Router } from 'express';
import { getUsers, updateUserRole } from '../controllers/user.controller.js';
import { authorize, protect } from '../middleware/auth.middleware.js';

const router = Router();

// All user management routes require an authenticated admin
router.use(protect, authorize('admin'));

router.get('/', getUsers);
router.patch('/:id/role', updateUserRole);

export default router;
