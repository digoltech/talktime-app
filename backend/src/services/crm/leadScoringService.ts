import {
  LeadRecommendationPriority,
  LeadRecommendedAction,
  PreferredPaymentMethod,
  Prisma,
} from '@prisma/client';

import { prisma } from '../../configs/database';
import { resolveEffectiveRuleConfig, type ScoreWeights } from './crmRuleConfigService';
import { upsertLeadRecommendation } from './recommendationService';

type ScoreReason = {
  code: string;
  delta: number;
  description: string;
};

type ScoreResult = {
  nextBestAction: {
    confidence: number;
    priority: LeadRecommendationPriority;
    recommendedAction: LeadRecommendedAction;
  };
  reasonBreakdown: Record<string, unknown>;
  reasonCodes: string[];
  score: number;
};

const terminalStatuses = new Set(['LOST', 'CANCELLED', 'CLOSED']);

const pickStatusDelta = (status: string, weights: ScoreWeights): number => {
  if (status === 'PENDING') return weights.statusPending;
  if (status === 'INTERESTED') return weights.statusInterested;
  if (status === 'NEGOTIATION') return weights.statusNegotiation;
  if (status === 'WON') return weights.statusWon;
  return 0;
};

const clampScore = (value: number) => Math.max(0, Math.min(100, Math.round(value)));

const buildAction = (
  score: number,
  status: string,
  hasPaymentPreference: boolean,
  hasUpcomingFollowUp: boolean,
  thresholds: { high: number; low: number; medium: number }
) => {
  if (status === 'NEGOTIATION' || score >= thresholds.high) {
    return {
      confidence: Math.min(95, score + 5),
      priority: LeadRecommendationPriority.HIGH,
      recommendedAction: LeadRecommendedAction.CALL_NOW,
    };
  }

  if (score >= thresholds.medium) {
    return {
      confidence: Math.min(90, score),
      priority: LeadRecommendationPriority.MEDIUM,
      recommendedAction:
        hasPaymentPreference && hasUpcomingFollowUp
          ? LeadRecommendedAction.SCHEDULE_VISIT
          : LeadRecommendedAction.SEND_OFFER,
    };
  }

  if (score >= thresholds.low) {
    return {
      confidence: Math.min(80, score + 10),
      priority: LeadRecommendationPriority.MEDIUM,
      recommendedAction: LeadRecommendedAction.NURTURE,
    };
  }

  return {
    confidence: Math.min(70, score + 15),
    priority: LeadRecommendationPriority.LOW,
    recommendedAction: LeadRecommendedAction.PRICE_DROP_ALERT,
  };
};

const calculateScore = (input: {
  activeCampaigns: { filterCriteria: Prisma.JsonValue | null; id: number }[];
  customer: {
    city: string | null;
    email: string | null;
    lastInteraction: Date | null;
    name: string;
    phoneNumber: string;
    preferredPaymentMethod: PreferredPaymentMethod | null;
    sales: { createdAt: Date }[];
  };
  followUps: { followUpDate: Date; status: string }[];
  lead: { createdAt: Date; nextFollowUp: Date | null; status: string };
  weights: ScoreWeights;
}): Omit<ScoreResult, 'nextBestAction'> => {
  const { activeCampaigns, customer, followUps, lead, weights } = input;
  const reasons: ScoreReason[] = [];

  const statusDelta = pickStatusDelta(lead.status, weights);
  reasons.push({
    code: `STATUS_${lead.status}`,
    delta: statusDelta,
    description: `Lead status contribution (${lead.status})`,
  });

  const createdDaysAgo = Math.floor((Date.now() - lead.createdAt.getTime()) / (1000 * 60 * 60 * 24));
  if (createdDaysAgo < 7) {
    reasons.push({
      code: 'RECENT_LEAD_7D',
      delta: weights.recencyFreshBonus,
      description: 'Lead created in last 7 days',
    });
  } else if (createdDaysAgo <= 30) {
    reasons.push({
      code: 'RECENT_LEAD_30D',
      delta: weights.recencyWarmBonus,
      description: 'Lead created in 7-30 day window',
    });
  } else {
    reasons.push({
      code: 'STALE_LEAD_30D_PLUS',
      delta: weights.recencyStalePenalty,
      description: 'Lead has stayed open for over 30 days',
    });
  }

  const missed = followUps.filter(f => f.status === 'MISSED').length;
  if (missed > 0) {
    reasons.push({
      code: 'FOLLOWUP_MISSED',
      delta: weights.followUpMissedPenalty,
      description: `${missed} missed follow-up(s)`,
    });
  }

  const completedRecently = followUps.some(
    f =>
      f.status === 'COMPLETED' &&
      Date.now() - f.followUpDate.getTime() <= 3 * 24 * 60 * 60 * 1000
  );
  if (completedRecently) {
    reasons.push({
      code: 'FOLLOWUP_COMPLETED_RECENT',
      delta: weights.followUpRecentCompletedBonus,
      description: 'Completed follow-up in last 3 days',
    });
  }

  if (lead.nextFollowUp && lead.nextFollowUp.getTime() <= Date.now()) {
    reasons.push({
      code: 'FOLLOWUP_OVERDUE',
      delta: weights.followUpOverduePenalty,
      description: 'Lead has overdue follow-up',
    });
  }

  const purchaseCount = customer.sales.length;
  if (purchaseCount > 0) {
    reasons.push({
      code: 'HAS_PURCHASE_HISTORY',
      delta: weights.engagementPurchaseBonus,
      description: 'Customer has purchase history',
    });
  }
  if (purchaseCount > 1) {
    reasons.push({
      code: 'REPEAT_CUSTOMER',
      delta: weights.engagementRepeatBonus,
      description: 'Customer is repeat buyer',
    });
  }

  const recentInteraction =
    customer.lastInteraction && Date.now() - customer.lastInteraction.getTime() <= 14 * 24 * 60 * 60 * 1000;
  if (recentInteraction) {
    reasons.push({
      code: 'RECENT_INTERACTION',
      delta: weights.engagementRecentInteractionBonus,
      description: 'Customer had recent interaction',
    });
  }

  const hasRequiredData = Boolean(customer.phoneNumber && customer.name);
  const hasCompleteData = Boolean(customer.phoneNumber && customer.name && customer.city && customer.email);
  if (!hasRequiredData) {
    reasons.push({
      code: 'DATA_INCOMPLETE',
      delta: weights.dataMissingPenalty,
      description: 'Missing required customer profile data',
    });
  } else if (hasCompleteData) {
    reasons.push({
      code: 'DATA_COMPLETE',
      delta: weights.dataCompletenessBonus,
      description: 'Lead profile has complete key fields',
    });
  }

  const preferredMethod = customer.preferredPaymentMethod;
  if (preferredMethod) {
    const matchedCampaign = activeCampaigns.some(c => {
      const criteria = c.filterCriteria as Record<string, unknown> | null;
      if (!criteria) return false;
      const methods = criteria.preferredPaymentMethods;
      return Array.isArray(methods) && methods.includes(preferredMethod);
    });

    if (matchedCampaign) {
      reasons.push({
        code: 'PAYMENT_OFFER_ALIGNMENT',
        delta: weights.paymentAlignmentBonus,
        description: 'Preferred payment aligns with active campaign targeting',
      });
    }
  }

  const rawScore = reasons.reduce((sum, reason) => sum + reason.delta, 0);
  const score = clampScore(rawScore);

  return {
    reasonBreakdown: {
      reasons,
      rawScore,
      status: lead.status,
    },
    reasonCodes: reasons.map(reason => reason.code),
    score,
  };
};

export async function recomputeLeadScore(leadId: number) {
  const lead = await prisma.lead.findUnique({
    where: { id: leadId },
    include: {
      customer: {
        select: {
          city: true,
          email: true,
          lastInteraction: true,
          name: true,
          phoneNumber: true,
          preferredPaymentMethod: true,
          sales: {
            where: { isActive: true },
            select: { createdAt: true },
          },
        },
      },
      followUps: {
        where: { isActive: true },
        orderBy: { followUpDate: 'desc' },
        select: { followUpDate: true, status: true },
      },
    },
  });

  if (!lead || !lead.customer) {
    throw new Error('Lead not found');
  }

  const storeIdFromFollowUp =
    (await prisma.followUp.findFirst({
      where: { isActive: true, leadId },
      orderBy: { createdAt: 'desc' },
      select: { storeId: true },
    }))?.storeId || undefined;

  const config = await resolveEffectiveRuleConfig(storeIdFromFollowUp);

  const activeCampaigns = await prisma.campaign.findMany({
    where: {
      isActive: true,
      ...(storeIdFromFollowUp ? { storeId: storeIdFromFollowUp } : {}),
      status: { in: ['DRAFT', 'SCHEDULED', 'SENDING', 'SENT'] },
    },
    select: { filterCriteria: true, id: true },
    take: 300,
    orderBy: { updatedAt: 'desc' },
  });

  const scoreResult = calculateScore({
    activeCampaigns,
    customer: lead.customer,
    followUps: lead.followUps,
    lead: {
      createdAt: lead.createdAt,
      nextFollowUp: lead.nextFollowUp,
      status: lead.status,
    },
    weights: config.weights,
  });

  const nextBestAction = buildAction(
    scoreResult.score,
    lead.status,
    Boolean(lead.preferredPaymentMethod || lead.customer.preferredPaymentMethod),
    Boolean(lead.nextFollowUp),
    config.thresholds
  );

  const finalScore = terminalStatuses.has(lead.status) ? 0 : scoreResult.score;

  await prisma.$transaction(async tx => {
    await tx.lead.update({
      where: { id: leadId },
      data: {
        leadScore: finalScore,
        scoreUpdatedAt: new Date(),
      },
    });

    await tx.leadScoreSnapshot.create({
      data: {
        leadId,
        reasonBreakdown: scoreResult.reasonBreakdown as Prisma.InputJsonValue,
        reasonCodes: scoreResult.reasonCodes,
        score: finalScore,
      },
    });
  });

  await upsertLeadRecommendation(leadId, nextBestAction);

  return {
    ...scoreResult,
    nextBestAction,
    score: finalScore,
  } as ScoreResult;
}

export async function getLeadIntelligence(leadId: number) {
  const [lead, snapshots, recommendations] = await Promise.all([
    prisma.lead.findUnique({
      where: { id: leadId },
      select: {
        id: true,
        leadScore: true,
        scoreUpdatedAt: true,
        status: true,
      },
    }),
    prisma.leadScoreSnapshot.findMany({
      where: { leadId },
      orderBy: { computedAt: 'desc' },
      take: 20,
    }),
    prisma.leadRecommendation.findMany({
      where: { leadId },
      orderBy: { generatedAt: 'desc' },
      take: 10,
    }),
  ]);

  if (!lead) {
    throw new Error('Lead not found');
  }

  return {
    latestRecommendation: recommendations[0] || null,
    lead,
    recommendations,
    snapshots,
  };
}

export async function recomputeLeadScoresBatch(input: {
  dateFrom?: Date;
  dateTo?: Date;
  limit?: number;
  status?: string;
  storeId?: number;
}) {
  const leads = await prisma.lead.findMany({
    where: {
      isActive: true,
      ...(input.status ? { status: input.status } : {}),
      ...(input.dateFrom || input.dateTo
        ? {
            createdAt: {
              ...(input.dateFrom ? { gte: input.dateFrom } : {}),
              ...(input.dateTo ? { lte: input.dateTo } : {}),
            },
          }
        : {}),
      ...(input.storeId
        ? {
            followUps: {
              some: { storeId: input.storeId, isActive: true },
            },
          }
        : {}),
    },
    orderBy: { updatedAt: 'desc' },
    take: input.limit || 200,
    select: { id: true },
  });

  let failed = 0;
  let recomputed = 0;

  for (const lead of leads) {
    try {
      await recomputeLeadScore(lead.id);
      recomputed += 1;
    } catch {
      failed += 1;
    }
  }

  return {
    failed,
    recomputed,
    total: leads.length,
  };
}

export async function recomputeScoresForCustomer(customerId: number) {
  const leads = await prisma.lead.findMany({
    where: { customerId, isActive: true },
    select: { id: true },
  });

  for (const lead of leads) {
    await recomputeLeadScore(lead.id);
  }

  return leads.length;
}

export async function runNightlyLeadScoreBackfill(batchSize = 300) {
  const staleBefore = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const leads = await prisma.lead.findMany({
    where: {
      isActive: true,
      OR: [{ scoreUpdatedAt: null }, { scoreUpdatedAt: { lt: staleBefore } }],
    },
    select: { id: true },
    take: batchSize,
    orderBy: { updatedAt: 'asc' },
  });

  let processed = 0;
  for (const lead of leads) {
    await recomputeLeadScore(lead.id);
    processed += 1;
  }

  return {
    processed,
    staleBefore,
    totalCandidates: leads.length,
  };
}
