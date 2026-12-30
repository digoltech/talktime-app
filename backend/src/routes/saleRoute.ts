import express from 'express';

import { permanentDeleteSale } from '../controllers/permanentDeleteController';
import {
  createOldPhoneSale,
  bulkAddOldPhoneSales,
  updateSale,
  deleteSale,
  getSaleById,
  getSales,
  getAllSales,
  createNewPhoneSale,
  bulkAddNewPhoneSales,
  getNewPhoneSales,
  createOtherInventorySale,
  bulkAddOtherInventorySales,
  getOtherInventorySales,
  exportSales,
} from '../controllers/saleController';
import { authenticate, authorize } from '../middlewares/auth';
import { idempotencyMiddleware } from '../middlewares/idempotency';
import { analyticsScopedRateLimiter } from '../middlewares/rateLimiter';
import { validateRequest } from '../middlewares/validateRequest';
import {
  bulkAddNewPhoneSalesBodySchema,
  bulkAddOldPhoneSalesBodySchema,
  createNewPhoneSaleBodySchema,
  createOldPhoneSaleBodySchema,
  updateSaleBodySchema,
  saleParamsSchema,
  getSalesQuerySchema,
  exportSalesSchema,
} from '../schemas/saleSchema';

const router = express.Router();

router.use(authenticate);

// ==================== ALL SALES ====================
router.get(
  '/',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ query: getSalesQuerySchema }),
  getAllSales
);
router.post(
  '/export',
  analyticsScopedRateLimiter,
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ body: exportSalesSchema }),
  exportSales
);

// ==================== OLD PHONE SALES ====================
router.post(
  '/old-phone',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  idempotencyMiddleware(),
  validateRequest({ body: createOldPhoneSaleBodySchema }),
  createOldPhoneSale
);

router.post(
  '/old-phone/bulk',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  idempotencyMiddleware(),
  validateRequest({ body: bulkAddOldPhoneSalesBodySchema }),
  bulkAddOldPhoneSales
);

router.get(
  '/old-phone',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ query: getSalesQuerySchema }),
  getSales
);

// ==================== NEW PHONE SALES ====================
router.post(
  '/new-phone',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  idempotencyMiddleware(),
  validateRequest({ body: createNewPhoneSaleBodySchema }),
  createNewPhoneSale
);

router.post(
  '/new-phone/bulk',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  idempotencyMiddleware(),
  validateRequest({ body: bulkAddNewPhoneSalesBodySchema }),
  bulkAddNewPhoneSales
);

router.get('/new-phone', authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']), getNewPhoneSales);

// ==================== OTHER INVENTORY SALES ====================
router.post(
  '/other-inventory',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  idempotencyMiddleware(),
  createOtherInventorySale
);

router.post(
  '/other-inventory/bulk',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  idempotencyMiddleware(),
  bulkAddOtherInventorySales
);

router.get(
  '/other-inventory',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  getOtherInventorySales
);

// ==================== GENERAL SALE OPERATIONS ====================
router.patch(
  '/:id',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ params: saleParamsSchema, body: updateSaleBodySchema }),
  updateSale
);

router.delete(
  '/:id',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ params: saleParamsSchema }),
  deleteSale
);

// Permanent delete - ADMIN only
router.delete(
  '/:id/permanent',
  authorize(['ADMIN']),
  validateRequest({ params: saleParamsSchema }),
  permanentDeleteSale
);

router.get(
  '/:id',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ params: saleParamsSchema }),
  getSaleById
);

// Legacy routes (kept for backward compatibility)
router.post(
  '/add',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  idempotencyMiddleware(),
  validateRequest({ body: createOldPhoneSaleBodySchema }),
  createOldPhoneSale
);
router.post(
  '/bulk-add',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  idempotencyMiddleware(),
  validateRequest({ body: bulkAddOldPhoneSalesBodySchema }),
  bulkAddOldPhoneSales
);

export default router;
