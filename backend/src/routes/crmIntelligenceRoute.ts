import { Router } from 'express';

import {
  campaignRecommendationPreview,
  exportCRMAnalyticsOverview,
  getCRMAnalyticsOverviewSummary,
  getCRMFunnelAnalytics,
  getRuleConfig,
  upsertRuleConfig,
} from '../controllers/crmIntelligenceController';
import { authenticate, authorize } from '../middlewares/auth';
import { validateRequest } from '../middlewares/validateRequest';
import {
  campaignRecommendationPreviewSchema,
  exportCRMAnalyticsBodySchema,
  crmAnalyticsOverviewQuerySchema,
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

router.get(
  '/analytics/overview',
  authorize(['ADMIN', 'STORE_MANAGER', 'EMPLOYEE']),
  validateRequest({ query: crmAnalyticsOverviewQuerySchema }),
  getCRMAnalyticsOverviewSummary
);

router.post(
  '/analytics/export',
  authorize(['ADMIN', 'STORE_MANAGER', 'EMPLOYEE']),
  validateRequest({ body: exportCRMAnalyticsBodySchema }),
  exportCRMAnalyticsOverview
);

export default router;
