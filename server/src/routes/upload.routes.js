import { Router } from 'express';
import { generateUploadSignature } from '../controllers/upload.controller.js';
import { authorize, protect } from '../middleware/auth.middleware.js';

const router = Router();

router.post('/signature', protect, authorize('admin', 'sales'), generateUploadSignature);

export default router;
