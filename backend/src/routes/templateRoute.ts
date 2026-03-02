import { Router } from 'express';

import {
  createTemplate,
  getTemplates,
  getTemplateById,
  updateTemplate,
  deleteTemplate,
  submitTemplateForApproval,
  getApprovedTemplates,
  duplicateTemplate,
  previewTemplate,
  exportTemplates,
} from '../controllers/templateController';
import { authenticate, authorize } from '../middlewares/auth';
import { validateRequest } from '../middlewares/validateRequest';
import {
  createTemplateSchema,
  updateTemplateSchema,
  templateParamsSchema,
  getTemplatesQuerySchema,
  submitForApprovalSchema,
  exportTemplatesSchema,
} from '../schemas/templateSchema';

const router = Router();

// All routes require authentication
router.use(authenticate, authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']));

// Template CRUD
router.post('/', validateRequest({ body: createTemplateSchema }), createTemplate);

router.get('/', validateRequest({ query: getTemplatesQuerySchema }), getTemplates);
router.post('/export', validateRequest({ body: exportTemplatesSchema }), exportTemplates);

// Get approved WhatsApp templates (for campaign creation)
router.get('/approved', getApprovedTemplates);

router.get('/:id', validateRequest({ params: templateParamsSchema }), getTemplateById);

router.patch(
  '/:id',
  validateRequest({ params: templateParamsSchema, body: updateTemplateSchema }),
  updateTemplate
);

router.delete('/:id', validateRequest({ params: templateParamsSchema }), deleteTemplate);

// Template actions
router.post(
  '/:id/submit-for-approval',
  validateRequest({ params: templateParamsSchema, body: submitForApprovalSchema }),
  submitTemplateForApproval
);

router.post(
  '/:id/duplicate',
  validateRequest({ params: templateParamsSchema }),
  duplicateTemplate
);

router.post(
  '/:id/preview',
  validateRequest({ params: templateParamsSchema }),
  previewTemplate
);

export default router;
