import { CRMRuleScopeType } from '@prisma/client';
import type { Request, Response } from 'express';

import {
  getRuleConfigDetails,
  saveRuleConfig,
  type ActionThresholds,
  type ScoreWeights,
} from '../services/crm/crmRuleConfigService';
import { getCRMAnalyticsOverview } from '../services/crm/crmAnalyticsOverviewService';
import { getFunnelAnalytics } from '../services/crm/funnelAnalyticsService';
import { buildExportPayload, type ExportFormat } from '../utils/exportFile';
import { generateCampaignRecommendations } from '../services/crm/campaignRecommendationService';
import { badRequestResponse, errorResponse, successResponse, unauthorizedResponse } from '../utils/apiResponse';

const toExportRows = (analytics: Awaited<ReturnType<typeof getCRMAnalyticsOverview>>) => {
  const rows: Record<string, unknown>[] = [];

  Object.entries(analytics.overview || {}).forEach(([metric, value]) => {
    rows.push({ section: 'OVERVIEW', label: metric, value });
  });

  Object.entries(analytics.funnel?.stageCounts || {}).forEach(([label, count]) => {
    rows.push({ section: 'FUNNEL', label, value: count });
  });

  (analytics.sourceBreakdown || []).forEach((row) => {
    rows.push({ section: 'LEAD_SOURCES', label: row.label, value: row.count });
  });

  (analytics.stageBreakdown || []).forEach((row) => {
    rows.push({ section: 'PIPELINE_STAGES', label: row.label, value: row.count });
  });

  (analytics.ownerBreakdown || []).forEach((row) => {
    rows.push({ section: 'OWNER_PERFORMANCE', label: row.label, value: row.count });
  });

  (analytics.followUpBreakdown?.statuses || []).forEach((row) => {
    rows.push({ section: 'FOLLOW_UP_STATUSES', label: row.label, value: row.count });
  });
  rows.push({
    section: 'FOLLOW_UP_STATUSES',
    label: 'OVERDUE',
    value: analytics.followUpBreakdown?.overdue || 0,
  });

  (analytics.campaignBreakdown?.statuses || []).forEach((row) => {
    rows.push({ section: 'CAMPAIGN_STATUSES', label: row.label, value: row.count });
  });
  Object.entries(analytics.campaignBreakdown?.totals || {}).forEach(([metric, value]) => {
    rows.push({ section: 'CAMPAIGN_TOTALS', label: metric, value });
  });

  (analytics.templateBreakdown || []).forEach((row) => {
    rows.push({ section: 'TEMPLATE_STATUSES', label: row.label, value: row.count });
  });

  (analytics.reasonBreakdown?.wins || []).forEach((row) => {
    rows.push({ section: 'WIN_REASONS', label: row.label, value: row.count });
  });
  (analytics.reasonBreakdown?.losses || []).forEach((row) => {
    rows.push({ section: 'LOSS_REASONS', label: row.label, value: row.count });
  });

  (analytics.activityBreakdown || []).forEach((row) => {
    rows.push({ section: 'ACTIVITY_TYPES', label: row.label, value: row.count });
  });

  return rows;
};

export const getRuleConfig = async (req: Request, res: Response): Promise<void> => {
  try {
    const storeId = req.query.storeId ? Number(req.query.storeId) : undefined;
    const config = await getRuleConfigDetails(storeId);
    successResponse(res, config, 'Rule config retrieved');
  } catch (error) {
    errorResponse(res, 'Failed to get CRM rules config', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const upsertRuleConfig = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const userRole = req.user?.role;
    const userStoreId = req.user?.storeId;

    if (!userId || !userRole) {
      unauthorizedResponse(res, 'Unauthorized');
      return;
    }

    const {
      scopeType,
      storeId,
      thresholds,
      weights,
    } = req.body as {
      scopeType: CRMRuleScopeType;
      storeId?: number;
      thresholds: ActionThresholds;
      weights: ScoreWeights;
    };

    if (scopeType === CRMRuleScopeType.GLOBAL && userRole !== 'ADMIN') {
      unauthorizedResponse(res, 'Only admin can edit global config');
      return;
    }

    if (scopeType === CRMRuleScopeType.STORE && userRole === 'STORE_MANAGER') {
      if (!userStoreId || (storeId && storeId !== userStoreId)) {
        unauthorizedResponse(res, 'Store manager can only edit own store config');
        return;
      }
    }

    const saved = await saveRuleConfig({
      createdById: userId,
      scopeType,
      storeId: scopeType === CRMRuleScopeType.STORE ? (storeId || userStoreId || undefined) : undefined,
      thresholds,
      weights,
    });

    successResponse(res, saved, 'Rule config saved');
  } catch (error) {
    errorResponse(res, 'Failed to save CRM rules config', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const campaignRecommendationPreview = async (req: Request, res: Response): Promise<void> => {
  try {
    const { campaignContext, storeId } = req.body as {
      campaignContext?: Record<string, unknown>;
      storeId?: number;
    };

    const topSegments = await generateCampaignRecommendations({
      campaignContext,
      storeId,
    });

    successResponse(
      res,
      {
        topSegments,
      },
      'Campaign recommendations generated'
    );
  } catch (error) {
    errorResponse(res, 'Failed to generate campaign recommendations', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const getCRMFunnelAnalytics = async (req: Request, res: Response): Promise<void> => {
  try {
    const analytics = await getFunnelAnalytics({
      dateFrom: req.query.dateFrom ? new Date(String(req.query.dateFrom)) : undefined,
      dateTo: req.query.dateTo ? new Date(String(req.query.dateTo)) : undefined,
      employeeId: req.query.employeeId ? Number(req.query.employeeId) : undefined,
      inventoryType: req.query.inventoryType ? String(req.query.inventoryType) : undefined,
      paymentPref: req.query.paymentPref ? String(req.query.paymentPref) : undefined,
      source: req.query.source ? String(req.query.source) : undefined,
      storeId: req.query.storeId ? Number(req.query.storeId) : undefined,
    });

    successResponse(res, analytics, 'CRM funnel analytics retrieved');
  } catch (error) {
    errorResponse(res, 'Failed to load CRM funnel analytics', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const getCRMAnalyticsOverviewSummary = async (req: Request, res: Response): Promise<void> => {
  try {
    const requesterIsAdmin = req.user?.role === 'ADMIN';
    const scopedStoreId = requesterIsAdmin ? undefined : req.user?.storeId ?? undefined;
    const requestedStoreId = req.query.storeId ? Number(req.query.storeId) : undefined;

    const analytics = await getCRMAnalyticsOverview({
      dateFrom: req.query.dateFrom ? new Date(String(req.query.dateFrom)) : undefined,
      dateTo: req.query.dateTo ? new Date(String(req.query.dateTo)) : undefined,
      employeeId: req.query.employeeId ? Number(req.query.employeeId) : undefined,
      leadStage: req.query.leadStage ? String(req.query.leadStage) : undefined,
      paymentPref: req.query.paymentPref ? String(req.query.paymentPref) : undefined,
      source: req.query.source ? String(req.query.source) : undefined,
      storeId: scopedStoreId ?? requestedStoreId,
      templateStatus: req.query.templateStatus ? String(req.query.templateStatus) : undefined,
    });

    successResponse(res, analytics, 'CRM analytics overview retrieved');
  } catch (error) {
    errorResponse(res, 'Failed to load CRM analytics overview', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const exportCRMAnalyticsOverview = async (req: Request, res: Response): Promise<void> => {
  try {
    const { format, dateFrom, dateTo, employeeId, leadStage, paymentPref, source, storeId, templateStatus } =
      req.body as {
        format?: ExportFormat;
        dateFrom?: string;
        dateTo?: string;
        employeeId?: number;
        leadStage?: string;
        paymentPref?: string;
        source?: string;
        storeId?: number;
        templateStatus?: string;
      };

    if (!format) {
      badRequestResponse(res, 'Export format is required');
      return;
    }

    const requesterIsAdmin = req.user?.role === 'ADMIN';
    const scopedStoreId = requesterIsAdmin ? undefined : req.user?.storeId ?? undefined;

    const analytics = await getCRMAnalyticsOverview({
      dateFrom: dateFrom ? new Date(dateFrom) : undefined,
      dateTo: dateTo ? new Date(dateTo) : undefined,
      employeeId: employeeId || undefined,
      leadStage: leadStage || undefined,
      paymentPref: paymentPref || undefined,
      source: source || undefined,
      storeId: scopedStoreId ?? storeId,
      templateStatus: templateStatus || undefined,
    });

    const payload = buildExportPayload(toExportRows(analytics), format, 'crm-analytics-overview');
    successResponse(res, payload, 'CRM analytics exported successfully');
  } catch (error) {
    errorResponse(res, 'Failed to export CRM analytics overview', 500, 'INTERNAL_ERROR', error as Error);
  }
};
