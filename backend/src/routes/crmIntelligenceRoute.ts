import { Router } from 'express';

import {
  campaignRecommendationPreview,
  getCRMFunnelAnalytics,
  getRuleConfig,
  upsertRuleConfig,
} from '../controllers/crmIntelligenceController';
import { authenticate, authorize } from '../middlewares/auth';
import { validateRequest } from '../middlewares/validateRequest';
import {
  campaignRecommendationPreviewSchema,
  crmFunnelAnalyticsQuerySchema,
  upsertCRMRuleConfigSchema,
} from '../schemas/crmIntelligenceSchema';

const router = Router();

router.use(authenticate);

router.get(
  '/rules/config',
  authorize(['ADMIN', 'STORE_MANAGER', 'EMPLOYEE']),
  getRuleConfig
);

router.put(
  '/rules/config',
  authorize(['ADMIN', 'STORE_MANAGER']),
  validateRequest({ body: upsertCRMRuleConfigSchema }),
  upsertRuleConfig
);

router.post(
  '/campaigns/recommendations/preview',
  authorize(['ADMIN', 'STORE_MANAGER', 'EMPLOYEE']),
  validateRequest({ body: campaignRecommendationPreviewSchema }),
  campaignRecommendationPreview
);

router.get(
  '/analytics/funnel',
  authorize(['ADMIN', 'STORE_MANAGER', 'EMPLOYEE']),
  validateRequest({ query: crmFunnelAnalyticsQuerySchema }),
  getCRMFunnelAnalytics
);

export default router;
