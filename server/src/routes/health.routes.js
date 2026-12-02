import { Router } from 'express';

const router = Router();

/**
 * GET /api/health
 * Basic health-check endpoint to verify the server is running.
 */
router.get('/', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'LumosCart API',
    timestamp: new Date().toISOString(),
  });
});

export default router;
