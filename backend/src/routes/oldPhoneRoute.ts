import express from 'express';

import {
  getTotalPurchasesByDate,
  getTotalPurchasesByDateRange,
  getPurchaseStatusCounts,
  getPurchaseByStore,
} from '../controllers/oldPhoneAnalyticsController';
import {
  addOldPhone,
  assignPrice,
  finalizePurchase,
  updateOldPhone,
  updatePricing,
  deleteOldPhone,
  getAllOldPhones,
  getOldPhoneById,
  getLiveStatus,
  getOldPhonesByBrand,
  exportOldPhones,
  exportPurchasedOldPhones,
} from '../controllers/oldPhoneController';
import { permanentDeleteOldPhone } from '../controllers/permanentDeleteController';
import { authenticate, authorize } from '../middlewares/auth';
import { idempotencyMiddleware } from '../middlewares/idempotency';
import { analyticsScopedRateLimiter } from '../middlewares/rateLimiter';
import { validateRequest } from '../middlewares/validateRequest';
import {
  updateOldPhoneBodySchema,
  assignPriceBodySchema,
  finalizePurchaseBodySchema,
  updatePricingBodySchema,
  updateOldPhoneParamsSchema,
  assignPriceParamsSchema,
  finalizePurchaseParamsSchema,
  updatePricingParamsSchema,
  deleteOldPhoneParamsSchema,
  getAllOldPhonesQuerySchema,
  getOldPhoneByIdParamsSchema,
  exportOldPhonesSchema,
} from '../schemas/oldPhoneSchema';

const router = express.Router();

router.use(authenticate);

// ==================== ANALYTICS ====================
router.get(
  '/analytics/by-date',
  analyticsScopedRateLimiter,
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  getTotalPurchasesByDate
);
router.get(
  '/analytics/by-date-range',
  analyticsScopedRateLimiter,
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  getTotalPurchasesByDateRange
);
router.get(
  '/analytics/status-counts',
  analyticsScopedRateLimiter,
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  getPurchaseStatusCounts
);
router.get(
  '/analytics/by-store',
  analyticsScopedRateLimiter,
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  getPurchaseByStore
);

router.get('/live-status', authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']), getLiveStatus);
router.post(
  '/export',
  analyticsScopedRateLimiter,
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ body: exportOldPhonesSchema }),
  exportOldPhones
);
router.post(
  '/export-purchased',
  analyticsScopedRateLimiter,
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ body: exportOldPhonesSchema }),
  exportPurchasedOldPhones
);

router.post(
  '/add',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  // validateRequest({ body: addOldPhoneBodySchema }),
  addOldPhone
);

router.patch(
  '/:id',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({
    params: updateOldPhoneParamsSchema,
    body: updateOldPhoneBodySchema,
  }),
  updateOldPhone
);

router.patch(
  '/assign-price/:id',
  authorize(['ADMIN', 'STORE_MANAGER']),
  validateRequest({
    params: assignPriceParamsSchema,
    body: assignPriceBodySchema,
  }),
  assignPrice
);

router.patch(
  '/finalize/:id',
  authorize(['ADMIN', 'STORE_MANAGER', 'EMPLOYEE']),
  idempotencyMiddleware(),
  validateRequest({
    params: finalizePurchaseParamsSchema,
    body: finalizePurchaseBodySchema,
  }),
  finalizePurchase
);

router.patch(
  '/update-pricing/:id',
  authorize(['ADMIN', 'STORE_MANAGER']),
  validateRequest({
    params: updatePricingParamsSchema,
    body: updatePricingBodySchema,
  }),
  updatePricing
);

router.delete(
  '/:id',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ params: deleteOldPhoneParamsSchema }),
  deleteOldPhone
);

// Permanent delete - ADMIN only
router.delete(
  '/:id/permanent',
  authorize(['ADMIN']),
  validateRequest({ params: deleteOldPhoneParamsSchema }),
  permanentDeleteOldPhone
);

router.get(
  '/',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ query: getAllOldPhonesQuerySchema }),
  getAllOldPhones
);

router.get('/by-brand', authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']), getOldPhonesByBrand);

router.get(
  '/:id',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ params: getOldPhoneByIdParamsSchema }),
  getOldPhoneById
);

export default router;
