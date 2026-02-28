import express from 'express';

import {
  actOnRecommendationEndpoint,
  createLead,
  exportLeads,
  getLeadIntelligenceEndpoint,
  importLeads,
  listLeads,
  recomputeLeadScoreEndpoint,
  recomputeLeadScoresBatchEndpoint,
  updateLeadStatus,
  getLeadById,
  updateLeadFollowUp,
  deleteLead,
} from '../controllers/leadController';
import { permanentDeleteLead } from '../controllers/permanentDeleteController';
import { authenticate, authorize } from '../middlewares/auth';
import { validateRequest } from '../middlewares/validateRequest';
import {
  actOnRecommendationSchema,
  createLeadSchema,
  exportLeadsSchema,
  importLeadsSchema,
  recomputeLeadScoresBatchSchema,
} from '../schemas/leadSchema';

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
router.post(
  '/recompute-scores',
  authorize(['ADMIN', 'STORE_MANAGER']),
  validateRequest({ body: recomputeLeadScoresBatchSchema }),
  recomputeLeadScoresBatchEndpoint
);

router.get('/', authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']), listLeads);
router.post('/:id/recompute-score', authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']), recomputeLeadScoreEndpoint);
router.get('/:id/intelligence', authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']), getLeadIntelligenceEndpoint);
router.post(
  '/:id/recommendations/:recId/act',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ body: actOnRecommendationSchema }),
  actOnRecommendationEndpoint
);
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
