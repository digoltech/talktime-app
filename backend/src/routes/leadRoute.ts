import express from 'express';

import {
  createLead,
  exportLeads,
  importLeads,
  listLeads,
  updateLeadStatus,
  getLeadById,
  updateLeadFollowUp,
  deleteLead,
} from '../controllers/leadController';
import { permanentDeleteLead } from '../controllers/permanentDeleteController';
import { authenticate, authorize } from '../middlewares/auth';
import { validateRequest } from '../middlewares/validateRequest';
import { createLeadSchema, exportLeadsSchema, importLeadsSchema } from '../schemas/leadSchema';

const router = express.Router();

router.use(authenticate);

router.post(
  '/add',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ body: createLeadSchema }),
  createLead
);
router.post(
  '/import',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ body: importLeadsSchema }),
  importLeads
);
router.post(
  '/export',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ body: exportLeadsSchema }),
  exportLeads
);

router.get('/', authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']), listLeads);
router.patch('/:id/status', authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']), updateLeadStatus);
router.patch(
  '/:id/followup',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  updateLeadFollowUp
);
router.delete('/:id', authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']), deleteLead);

// Permanent delete - ADMIN only
router.delete('/:id/permanent', authorize(['ADMIN']), permanentDeleteLead);

router.get('/:id', authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']), getLeadById);

export default router;
