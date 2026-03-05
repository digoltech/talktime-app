import { Router } from 'express';

import { getSignedReadUrl, getSignedUploadUrl } from '../controllers/mediaController';
import { authenticate, authorize } from '../middlewares/auth';
import { validateRequest } from '../middlewares/validateRequest';
import { createSignedReadBodySchema, createSignedUploadBodySchema } from '../schemas/mediaSchema';

const router = Router();

router.use(authenticate, authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']));

router.post('/upload/sign', validateRequest({ body: createSignedUploadBodySchema }), getSignedUploadUrl);
router.post('/read/sign', validateRequest({ body: createSignedReadBodySchema }), getSignedReadUrl);

export default router;
