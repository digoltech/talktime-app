import express from 'express';

import {
  getSalesByDate as getAnalyticsByDate,
  getSalesByDateRange as getAnalyticsByDateRange,
  getSalesStatusCounts as getAnalyticsStatusCounts,
  getSalesByStore as getAnalyticsByStore,
} from '../controllers/newPhoneAnalyticsController';
import {
  addNewPhone,
  updateNewPhone,
  deleteNewPhone,
  deleteVariant,
  getAllNewPhone,
  getNewPhoneById,
  getLowStockAlerts,
  getBrandCount,
  getPhonesByBrand,
  getAllVariantsByPhoneId,
  getLiveStatus,
  exportNewPhones,
} from '../controllers/newPhoneController';
import {
  permanentDeleteNewPhone,
  permanentDeletePhoneVariant,
} from '../controllers/permanentDeleteController';
import { authenticate, authorize } from '../middlewares/auth';
import { analyticsScopedRateLimiter } from '../middlewares/rateLimiter';
import { validateRequest } from '../middlewares/validateRequest';
import {
  addNewPhoneBodySchema,
  updateNewPhoneBodySchema,
  updateNewPhoneParamsSchema,
  getAllNewPhonesQuerySchema,
  getNewPhoneByIdParamsSchema,
  getLowStockAlertsQuerySchema,
  getBrandCountQuerySchema,
  getPhonesByBrandParamsSchema,
  exportNewPhonesSchema,
} from '../schemas/newPhoneSchema';

const router = express.Router();

router.use(authenticate);

// ==================== ANALYTICS ====================
router.get(
  '/analytics/by-date',
  analyticsScopedRateLimiter,
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  getAnalyticsByDate
);
router.get(
  '/analytics/by-date-range',
  analyticsScopedRateLimiter,
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  getAnalyticsByDateRange
);
router.get(
  '/analytics/status-counts',
  analyticsScopedRateLimiter,
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  getAnalyticsStatusCounts
);
router.get(
  '/analytics/by-store',
  analyticsScopedRateLimiter,
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  getAnalyticsByStore
);

router.get('/live-status', authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']), getLiveStatus);
router.post(
  '/export',
  analyticsScopedRateLimiter,
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ body: exportNewPhonesSchema }),
  exportNewPhones
);

router.post(
  '/add',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ body: addNewPhoneBodySchema }),
  addNewPhone
);

router.get(
  '/',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ query: getAllNewPhonesQuerySchema }),
  getAllNewPhone
);

router.patch(
  '/:id',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({
    params: updateNewPhoneParamsSchema,
    body: updateNewPhoneBodySchema,
  }),
  updateNewPhone
);

router.delete(
  '/:id',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ params: updateNewPhoneParamsSchema }),
  deleteNewPhone
);

// Permanent delete - ADMIN only
router.delete(
  '/:id/permanent',
  authorize(['ADMIN']),
  validateRequest({ params: updateNewPhoneParamsSchema }),
  permanentDeleteNewPhone
);

router.get(
  '/variants/:id',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ params: updateNewPhoneParamsSchema }),
  getAllVariantsByPhoneId
);

router.delete(
  '/deleteVariant/:id',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ params: updateNewPhoneParamsSchema }),
  deleteVariant
);

// Permanent delete variant - ADMIN only
router.delete(
  '/deleteVariant/:id/permanent',
  authorize(['ADMIN']),
  validateRequest({ params: updateNewPhoneParamsSchema }),
  permanentDeletePhoneVariant
);

router.get(
  '/low-stock',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ query: getLowStockAlertsQuerySchema }),
  getLowStockAlerts
);

router.get(
  '/brand-count',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ query: getBrandCountQuerySchema }),
  getBrandCount
);

router.get(
  '/brand/:brand',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({
    params: getPhonesByBrandParamsSchema,
  }),
  getPhonesByBrand
);

router.get(
  '/:id',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ params: getNewPhoneByIdParamsSchema }),
  getNewPhoneById
);

export default router;
