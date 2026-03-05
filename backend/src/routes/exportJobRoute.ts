import { Router } from 'express';

import {
  createExportJobHandler,
  getExportJobByIdHandler,
  listExportJobsHandler,
} from '../controllers/exportJobController';
import { authenticate } from '../middlewares/auth';
import { analyticsScopedRateLimiter } from '../middlewares/rateLimiter';

const router = Router();

router.use(authenticate);
router.post('/jobs', analyticsScopedRateLimiter, createExportJobHandler);
router.get('/jobs', listExportJobsHandler);
router.get('/jobs/:jobId', getExportJobByIdHandler);

export default router;

