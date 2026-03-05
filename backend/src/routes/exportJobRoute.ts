import { Router } from 'express';

import {
  createExportJobHandler,
  deleteExportJobHandler,
  getExportJobByIdHandler,
  listExportJobsHandler,
  retryExportJobHandler,
} from '../controllers/exportJobController';
import { authenticate } from '../middlewares/auth';
import { analyticsScopedRateLimiter } from '../middlewares/rateLimiter';

const router = Router();

router.use(authenticate);
router.post('/jobs', analyticsScopedRateLimiter, createExportJobHandler);
router.get('/jobs', listExportJobsHandler);
router.get('/jobs/:jobId', getExportJobByIdHandler);
router.post('/jobs/:jobId/retry', analyticsScopedRateLimiter, retryExportJobHandler);
router.delete('/jobs/:jobId', analyticsScopedRateLimiter, deleteExportJobHandler);

export default router;
