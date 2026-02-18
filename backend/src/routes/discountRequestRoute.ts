// routes/discountRequestRoutes.ts

import express from 'express';

import {
  addDiscountRequest,
  updateDiscountRequest,
  reviewDiscountRequest,
  deleteDiscountRequest,
  getAllDiscountRequests,
  getDiscountRequestById,
  getDiscountByInventoryId,
} from '../controllers/discountRequestController';
import { permanentDeleteDiscountRequest } from '../controllers/permanentDeleteController';
import { authenticate, authorize } from '../middlewares/auth';
import { validateRequest } from '../middlewares/validateRequest';
import {
  addDiscountRequestBodySchema,
  updateDiscountRequestBodySchema,
  reviewDiscountRequestBodySchema,
  updateDiscountRequestParamsSchema,
  reviewDiscountRequestParamsSchema,
  deleteDiscountRequestParamsSchema,
  getAllDiscountRequestsQuerySchema,
  getDiscountRequestByIdParamsSchema,
} from '../schemas/discountRequestSchema';

const router = express.Router();

router.use(authenticate);

router.post(
  '/add',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ body: addDiscountRequestBodySchema }),
  addDiscountRequest
);

router.patch(
  '/:id',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({
    params: updateDiscountRequestParamsSchema,
    body: updateDiscountRequestBodySchema,
  }),
  updateDiscountRequest
);

router.patch(
  '/review/:id',
  authorize(['ADMIN', 'STORE_MANAGER']),
  validateRequest({
    params: reviewDiscountRequestParamsSchema,
    body: reviewDiscountRequestBodySchema,
  }),
  reviewDiscountRequest
);

router.delete(
  '/:id',
  authorize(['ADMIN', 'STORE_MANAGER']),
  validateRequest({ params: deleteDiscountRequestParamsSchema }),
  deleteDiscountRequest
);

// Permanent delete - ADMIN only
router.delete(
  '/:id/permanent',
  authorize(['ADMIN']),
  validateRequest({ params: deleteDiscountRequestParamsSchema }),
  permanentDeleteDiscountRequest
);

router.get(
  '/inventory/:id',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  // validateRequest({ params: updateDiscountRequestParamsSchema }),
  getDiscountByInventoryId
);

router.get(
  '/',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ query: getAllDiscountRequestsQuerySchema }),
  getAllDiscountRequests
);

router.get(
  '/:id',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ params: getDiscountRequestByIdParamsSchema }),
  getDiscountRequestById
);

export default router;
