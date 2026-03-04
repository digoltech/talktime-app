import { prisma } from '../../configs/database';
import { getFunnelAnalytics } from './funnelAnalyticsService';

type Input = {
  dateFrom?: Date;
  dateTo?: Date;
  employeeId?: number;
  paymentPref?: string;
  source?: string;
  storeId?: number;
  leadStage?: string;
  templateStatus?: string;
};

const terminalStages = new Set(['WON', 'LOST']);

const toStage = (pipelineStage?: string | null, status?: string | null) => {
  const raw = (pipelineStage || status || 'NEW_LEAD').toUpperCase();
  const legacyMap: Record<string, string> = {
    PENDING: 'NEW_LEAD',
    NEGOTIATION: 'QUALIFIED',
    CANCELLED: 'LOST',
    CLOSED: 'LOST',
  };
  return legacyMap[raw] || raw;
};

const inDateFilter = (dateFrom?: Date, dateTo?: Date) =>
  dateFrom || dateTo
    ? {
        ...(dateFrom ? { gte: dateFrom } : {}),
        ...(dateTo ? { lte: dateTo } : {}),
      }
    : undefined;

const toCountRows = (map: Map<string, number>) =>
  Array.from(map.entries())
    .map(([label, count]) => ({ count, label }))
    .sort((a, b) => b.count - a.count);

export async function getCRMAnalyticsOverview(input: Input) {
  const leadWhere: any = { isActive: true };
  const createdAtFilter = inDateFilter(input.dateFrom, input.dateTo);

  if (createdAtFilter) {
    leadWhere.createdAt = createdAtFilter;
  }
  if (input.source) {
    leadWhere.leadSource = input.source;
  }
  if (input.paymentPref) {
    leadWhere.preferredPaymentMethod = input.paymentPref;
  }
  if (input.leadStage) {
    leadWhere.OR = [{ pipelineStage: input.leadStage }, { status: input.leadStage }];
  }
  if (input.storeId || input.employeeId) {
    leadWhere.followUps = {
      some: {
        ...(input.storeId ? { storeId: input.storeId } : {}),
        ...(input.employeeId ? { assignedToId: input.employeeId } : {}),
        isActive: true,
      },
    };
  }

  const followUpWhere: any = { isActive: true };
  const followUpDateFilter = inDateFilter(input.dateFrom, input.dateTo);
  if (followUpDateFilter) {
    followUpWhere.followUpDate = followUpDateFilter;
  }
  if (input.storeId) {
    followUpWhere.storeId = input.storeId;
  }
  if (input.employeeId) {
    followUpWhere.assignedToId = input.employeeId;
  }

  const campaignWhere: any = { isActive: true };
  if (createdAtFilter) {
    campaignWhere.createdAt = createdAtFilter;
  }
  if (input.storeId) {
    campaignWhere.storeId = input.storeId;
  }
  if (input.employeeId) {
    campaignWhere.createdById = input.employeeId;
  }

  const templateWhere: any = { isActive: true };
  if (createdAtFilter) {
    templateWhere.createdAt = createdAtFilter;
  }
  if (input.storeId) {
    templateWhere.storeId = input.storeId;
  }
  if (input.templateStatus) {
    templateWhere.whatsappStatus = input.templateStatus;
  }
  if (input.employeeId) {
    templateWhere.createdById = input.employeeId;
  }

  const activityWhere: any = { isActive: true };
  if (createdAtFilter) {
    activityWhere.createdAt = createdAtFilter;
  }
  if (input.storeId || input.employeeId) {
    activityWhere.customer = {
      followUps: {
        some: {
          ...(input.storeId ? { storeId: input.storeId } : {}),
          ...(input.employeeId ? { assignedToId: input.employeeId } : {}),
          isActive: true,
        },
      },
    };
  }

  const [leads, followUps, campaigns, templates, activities, funnel] = await Promise.all([
    prisma.lead.findMany({
      where: leadWhere,
      select: {
        id: true,
        leadSource: true,
        lossReason: true,
        ownerId: true,
        pipelineStage: true,
        status: true,
        winReason: true,
        owner: { select: { id: true, name: true } },
      },
    }),
    prisma.followUp.findMany({
      where: followUpWhere,
      select: {
        followUpDate: true,
        status: true,
      },
    }),
    prisma.campaign.findMany({
      where: campaignWhere,
      select: {
        status: true,
        sentToCount: true,
        deliveredCount: true,
        failedCount: true,
        readCount: true,
      },
    }),
    prisma.messageTemplate.findMany({
      where: templateWhere,
      select: {
        whatsappStatus: true,
      },
    }),
    prisma.customerActivity.findMany({
      where: activityWhere,
      select: {
        activityType: true,
      },
    }),
    getFunnelAnalytics({
      dateFrom: input.dateFrom,
      dateTo: input.dateTo,
      employeeId: input.employeeId,
      paymentPref: input.paymentPref,
      source: input.source,
      storeId: input.storeId,
    }),
  ]);

  const now = Date.now();

  const sourceMap = new Map<string, number>();
  const stageMap = new Map<string, number>();
  const ownerMap = new Map<string, number>();
  const winReasonMap = new Map<string, number>();
  const lossReasonMap = new Map<string, number>();

  let openLeads = 0;
  let wonLeads = 0;
  let lostLeads = 0;

  for (const lead of leads) {
    const stage = toStage(lead.pipelineStage, lead.status);
    stageMap.set(stage, (stageMap.get(stage) || 0) + 1);

    const source = (lead.leadSource || 'UNKNOWN').toUpperCase();
    sourceMap.set(source, (sourceMap.get(source) || 0) + 1);

    if (stage === 'WON') wonLeads += 1;
    else if (stage === 'LOST') lostLeads += 1;
    else if (!terminalStages.has(stage)) openLeads += 1;

    const ownerLabel = lead.owner?.name || (lead.ownerId ? `User #${lead.ownerId}` : 'Unassigned');
    ownerMap.set(ownerLabel, (ownerMap.get(ownerLabel) || 0) + 1);

    if (lead.winReason) {
      winReasonMap.set(lead.winReason, (winReasonMap.get(lead.winReason) || 0) + 1);
    }
    if (lead.lossReason) {
      lossReasonMap.set(lead.lossReason, (lossReasonMap.get(lead.lossReason) || 0) + 1);
    }
  }

  const followUpStatusMap = new Map<string, number>();
  let overdueFollowUps = 0;
  for (const followUp of followUps) {
    const status = (followUp.status || 'PENDING').toUpperCase();
    followUpStatusMap.set(status, (followUpStatusMap.get(status) || 0) + 1);
    if (status === 'PENDING' && new Date(followUp.followUpDate).getTime() < now) {
      overdueFollowUps += 1;
    }
  }

  const campaignStatusMap = new Map<string, number>();
  let totalCampaignRecipients = 0;
  let totalDelivered = 0;
  let totalRead = 0;
  let totalFailed = 0;
  for (const campaign of campaigns) {
    const status = (campaign.status || 'DRAFT').toUpperCase();
    campaignStatusMap.set(status, (campaignStatusMap.get(status) || 0) + 1);
    totalCampaignRecipients += campaign.sentToCount || 0;
    totalDelivered += campaign.deliveredCount || 0;
    totalRead += campaign.readCount || 0;
    totalFailed += campaign.failedCount || 0;
  }

  const templateStatusMap = new Map<string, number>();
  for (const template of templates) {
    const status = (template.whatsappStatus || 'DRAFT').toUpperCase();
    templateStatusMap.set(status, (templateStatusMap.get(status) || 0) + 1);
  }

  const activityTypeMap = new Map<string, number>();
  for (const activity of activities) {
    const type = (activity.activityType || 'UNKNOWN').toUpperCase();
    activityTypeMap.set(type, (activityTypeMap.get(type) || 0) + 1);
  }

  return {
    activityBreakdown: toCountRows(activityTypeMap).slice(0, 8),
    campaignBreakdown: {
      statuses: toCountRows(campaignStatusMap),
      totals: {
        failed: totalFailed,
        read: totalRead,
        recipients: totalCampaignRecipients,
        delivered: totalDelivered,
      },
    },
    filtersApplied: {
      dateFrom: input.dateFrom?.toISOString() || null,
      dateTo: input.dateTo?.toISOString() || null,
      employeeId: input.employeeId || null,
      leadStage: input.leadStage || null,
      paymentPref: input.paymentPref || null,
      source: input.source || null,
      storeId: input.storeId || null,
      templateStatus: input.templateStatus || null,
    },
    followUpBreakdown: {
      overdue: overdueFollowUps,
      statuses: toCountRows(followUpStatusMap),
    },
    funnel,
    overview: {
      activeTemplates: templates.length,
      openFollowUps: followUps.filter(item => (item.status || '').toUpperCase() === 'PENDING').length,
      overdueFollowUps,
      campaigns: campaigns.length,
      totalLeads: leads.length,
      openLeads,
      wonLeads,
      lostLeads,
    },
    ownerBreakdown: toCountRows(ownerMap).slice(0, 10),
    reasonBreakdown: {
      losses: toCountRows(lossReasonMap).slice(0, 6),
      wins: toCountRows(winReasonMap).slice(0, 6),
    },
    sourceBreakdown: toCountRows(sourceMap),
    stageBreakdown: toCountRows(stageMap),
    templateBreakdown: toCountRows(templateStatusMap),
  };
}
