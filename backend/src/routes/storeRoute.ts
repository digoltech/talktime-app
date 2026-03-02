import express from 'express';

import { permanentDeleteStore } from '../controllers/permanentDeleteController';
import {
  addStore,
  updateStore,
  deleteStore,
  exportStores,
  getAllStores,
  getStoreById,
  getDeactivatedStores,
  reactivateStore,
  updateWhatsAppConfig,
  getWhatsAppConfigStatus,
  testWhatsAppConnection,
  clearWhatsAppConfig,
} from '../controllers/storeController';
import { authenticate, authorize } from '../middlewares/auth';
import { validateRequest } from '../middlewares/validateRequest';
import {
  addStoreBodySchema,
  updateStoreBodySchema,
  updateStoreParamsSchema,
  deleteStoreParamsSchema,
  exportStoresSchema,
  getAllStoresQuerySchema,
  getStoreByIdParamsSchema,
} from '../schemas/storeSchema';

const router = express.Router();

router.post(
  '/add',
  authenticate,
  authorize(['ADMIN']),
  validateRequest({ body: addStoreBodySchema }),
  addStore
);

router.get('/', validateRequest({ query: getAllStoresQuerySchema }), getAllStores);

router.post(
  '/export',
  authenticate,
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ body: exportStoresSchema }),
  exportStores
);

router.get('/deactivated', authenticate, authorize(['ADMIN']), getDeactivatedStores);

router.put(
  '/reactivate/:id',
  authenticate,
  authorize(['ADMIN']),
  validateRequest({ params: updateStoreParamsSchema }),
  reactivateStore
);

router.put(
  '/:id',
  authenticate,
  authorize(['ADMIN', 'STORE_MANAGER']),
  validateRequest({ body: updateStoreBodySchema, params: updateStoreParamsSchema }),
  updateStore
);

router.delete(
  '/:id',
  authenticate,
  authorize(['ADMIN']),
  validateRequest({ params: deleteStoreParamsSchema }),
  deleteStore
);

// Permanent delete - ADMIN only
router.delete(
  '/:id/permanent',
  authenticate,
  authorize(['ADMIN']),
  validateRequest({ params: deleteStoreParamsSchema }),
  permanentDeleteStore
);

// WhatsApp Configuration Routes - ADMIN only
router.put(
  '/:id/whatsapp-config',
  authenticate,
  authorize(['ADMIN']),
  validateRequest({ params: updateStoreParamsSchema }),
  updateWhatsAppConfig
);

router.get(
  '/:id/whatsapp-config',
  authenticate,
  authorize(['ADMIN', 'STORE_MANAGER']),
  validateRequest({ params: getStoreByIdParamsSchema }),
  getWhatsAppConfigStatus
);

router.post(
  '/:id/whatsapp-config/test',
  authenticate,
  authorize(['ADMIN', 'STORE_MANAGER']),
  validateRequest({ params: getStoreByIdParamsSchema }),
  testWhatsAppConnection
);

router.delete(
  '/:id/whatsapp-config',
  authenticate,
  authorize(['ADMIN']),
  validateRequest({ params: deleteStoreParamsSchema }),
  clearWhatsAppConfig
);

router.get(
  '/:id',
  authenticate,
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ params: getStoreByIdParamsSchema }),
  getStoreById
);

export default router;
