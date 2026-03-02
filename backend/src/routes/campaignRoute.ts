import { Router } from 'express';

import {
  createCampaign,
  getCampaigns,
  getCampaignById,
  updateCampaign,
  addRecipientsToCampaign,
  sendCampaign,
  deleteCampaign,
  addFilteredRecipients,
  previewFilter,
  getFilterOptions,
  sendCampaignViaWhatsApp,
  exportCampaigns,
} from '../controllers/campaignController';
import { campaignRecommendationPreview } from '../controllers/crmIntelligenceController';
import { permanentDeleteCampaign } from '../controllers/permanentDeleteController';
import { authenticate, authorize } from '../middlewares/auth';
import { validateRequest } from '../middlewares/validateRequest';
import {
  createCampaignSchema,
  campaignParamsSchema,
  getCampaignsQuerySchema,
  addRecipientsSchema,
  updateCampaignSchema,
  exportCampaignsSchema,
} from '../schemas/campaignSchema';
import {
  customerFilterSchema,
  addFilterToCampaignSchema,
} from '../schemas/customerFilterSchema';
import { campaignRecommendationPreviewSchema } from '../schemas/crmIntelligenceSchema';

const router = Router();

// All routes require authentication
router.use(authenticate, authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']));

// Campaign CRUD
router.post('/', validateRequest({ body: createCampaignSchema }), createCampaign);
router.get('/', validateRequest({ query: getCampaignsQuerySchema }), getCampaigns);
router.post('/export', validateRequest({ body: exportCampaignsSchema }), exportCampaigns);

// Preview filter results
router.post(
  '/preview-filter',
  validateRequest({ body: customerFilterSchema }),
  previewFilter
);
router.post(
  '/recommendations/preview',
  validateRequest({ body: campaignRecommendationPreviewSchema }),
  campaignRecommendationPreview
);

// Get filter options (cities, states, tags, etc.)
router.get('/filter-options', getFilterOptions);

router.get('/:id', validateRequest({ params: campaignParamsSchema }), getCampaignById);
router.patch(
  '/:id',
  validateRequest({ params: campaignParamsSchema, body: updateCampaignSchema }),
  updateCampaign
);
router.delete('/:id', validateRequest({ params: campaignParamsSchema }), deleteCampaign);

// Permanent delete - ADMIN only
router.delete(
  '/:id/permanent',
  authorize(['ADMIN']),
  validateRequest({ params: campaignParamsSchema }),
  permanentDeleteCampaign
);

// Campaign recipient management
router.post(
  '/:id/recipients',
  validateRequest({ params: campaignParamsSchema, body: addRecipientsSchema }),
  addRecipientsToCampaign
);

// Filter-based recipient targeting
router.post(
  '/:id/filter-recipients',
  validateRequest({ params: campaignParamsSchema, body: addFilterToCampaignSchema }),
  addFilteredRecipients
);

// Campaign send actions
router.post('/:id/send', validateRequest({ params: campaignParamsSchema }), sendCampaign);

// Send via WhatsApp worker queue
router.post(
  '/:id/send-whatsapp',
  validateRequest({ params: campaignParamsSchema }),
  sendCampaignViaWhatsApp
);

export default router;
