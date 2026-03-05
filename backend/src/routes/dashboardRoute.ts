import { Router } from 'express';

import { getAdminDashboard } from '../controllers/dashboardController';
import { authenticate, authorize } from '../middlewares/auth';
import { dashboardRateLimiter } from '../middlewares/rateLimiter';

const router = Router();

router.use(authenticate);
router.get('/admin', dashboardRateLimiter, authorize(['ADMIN', 'STORE_MANAGER']), getAdminDashboard);

export default router;

