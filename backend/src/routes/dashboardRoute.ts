import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';

import { getAdminDashboard } from '../controllers/dashboardController';
import { authenticate, authorize } from '../middlewares/auth';
import { analyticsScopedRateLimiter, dashboardRateLimiter } from '../middlewares/rateLimiter';

const router = Router();

const analyticsIncludeLimiter = (req: Request, res: Response, next: NextFunction) => {
  const include = String(req.query.include || '');
  if (!include.includes('analytics')) {
    next();
    return;
  }
  analyticsScopedRateLimiter(req, res, next);
};

router.use(authenticate);
router.get(
  '/admin',
  dashboardRateLimiter,
  analyticsIncludeLimiter,
  authorize(['ADMIN', 'STORE_MANAGER', 'EMPLOYEE']),
  getAdminDashboard,
);

export default router;
