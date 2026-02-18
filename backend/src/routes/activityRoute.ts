import { Router } from 'express';

import {
  createActivity,
  getCustomerActivities,
  getRecentActivities,
  getActivityTypes,
} from '../controllers/activityController';
import { authenticate, authorize } from '../middlewares/auth';

const router = Router();

// All routes require authentication
router.use(authenticate, authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']));

// Activity endpoints
router.post('/', createActivity);
router.get('/types', getActivityTypes);
router.get('/recent', getRecentActivities);
router.get('/customer/:customerId', getCustomerActivities);

export default router;

