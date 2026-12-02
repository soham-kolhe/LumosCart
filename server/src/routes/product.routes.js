import { Router } from 'express';
import {
  createProduct,
  deleteProduct,
  getProductById,
  getProducts,
  updateProduct,
} from '../controllers/product.controller.js';
import { authorize, protect } from '../middleware/auth.middleware.js';

const router = Router();

router.get('/', getProducts);
router.get('/:id', getProductById);
router.post('/', protect, authorize('admin', 'sales'), createProduct);
router.put('/:id', protect, authorize('admin', 'sales'), updateProduct);
router.delete('/:id', protect, authorize('admin', 'sales'), deleteProduct);

export default router;
