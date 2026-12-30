import { Router } from 'express';

import { getSignedReadUrl, getSignedUploadUrl } from '../controllers/mediaController';
import { authenticate, authorize } from '../middlewares/auth';
import { uploadSignRateLimiter } from '../middlewares/rateLimiter';
import { validateRequest } from '../middlewares/validateRequest';
import { createSignedReadBodySchema, createSignedUploadBodySchema } from '../schemas/mediaSchema';

const router = Router();

router.use(authenticate, authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']));

router.post(
  '/upload/sign',
  uploadSignRateLimiter,
  validateRequest({ body: createSignedUploadBodySchema }),
  getSignedUploadUrl
);
router.post(
  '/read/sign',
  uploadSignRateLimiter,
  validateRequest({ body: createSignedReadBodySchema }),
  getSignedReadUrl
);

export default router;
