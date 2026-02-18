import express from 'express';

import {
  getSalesByDate,
  getSalesByDateRange,
  getSalesStatusCounts,
  getSalesByStore,
} from '../controllers/otherInventoryAnalyticsController';
import { authenticate, authorize } from '../middlewares/auth';

const router = express.Router();

router.use(authenticate);

// ==================== ANALYTICS ====================
router.get('/analytics/by-date', authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']), getSalesByDate);
router.get(
  '/analytics/by-date-range',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  getSalesByDateRange
);
router.get(
  '/analytics/status-counts',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  getSalesStatusCounts
);
router.get(
  '/analytics/by-store',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  getSalesByStore
);

export default router;
