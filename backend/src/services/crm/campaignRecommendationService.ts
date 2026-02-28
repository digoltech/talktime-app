import { Prisma } from '@prisma/client';

import { prisma } from '../../configs/database';
import { previewFilterCount, type CustomerFilter } from './customerFilterService';

type SegmentRecommendation = {
  confidence: number;
  criteria: CustomerFilter;
  estimatedReach: number;
  recentConversionRate: number;
  recommendedUseCase: string;
  segmentName: string;
};

const cap = (v: number, min = 0, max = 100) => Math.min(max, Math.max(min, Number(v.toFixed(2))));

const buildCandidates = (storeId?: number): SegmentRecommendation[] => [
  {
    confidence: 82,
    criteria: {
      audienceType: 'NEW_LEADS',
      leadStatuses: ['INTERESTED', 'NEGOTIATION'],
      ...(storeId ? { storeIds: [storeId] } : {}),
    },
    estimatedReach: 0,
    recentConversionRate: 0,
    recommendedUseCase: 'Push conversion for warm leads with direct salesperson follow-up.',
    segmentName: 'Warm Leads Follow-up',
  },
  {
    confidence: 78,
    criteria: {
      audienceType: 'EXISTING_CUSTOMERS',
      hasPurchased: true,
      preferredPaymentMethods: ['CREDIT_CARD', 'DEBIT_CARD', 'NET_BANKING'],
      ...(storeId ? { storeIds: [storeId] } : {}),
    },
    estimatedReach: 0,
    recentConversionRate: 0,
    recommendedUseCase: 'Run card and EMI offer campaigns for high-value repeat customers.',
    segmentName: 'Card/EMI Offer Audience',
  },
  {
    confidence: 72,
    criteria: {
      audienceType: 'NEW_LEADS',
      hasLead: true,
      leadStatuses: ['PENDING'],
      preferredPaymentMethods: ['UPI', 'CASH'],
      ...(storeId ? { storeIds: [storeId] } : {}),
    },
    estimatedReach: 0,
    recentConversionRate: 0,
    recommendedUseCase: 'Price-sensitive push for pending leads likely to convert with simple offers.',
    segmentName: 'UPI/Cash Value Leads',
  },
  {
    confidence: 68,
    criteria: {
      audienceType: 'EXISTING_CUSTOMERS',
      hasPurchased: true,
      minPurchaseCount: 2,
      ...(storeId ? { storeIds: [storeId] } : {}),
    },
    estimatedReach: 0,
    recentConversionRate: 0,
    recommendedUseCase: 'Loyalty retention: launch upsell/cross-sell campaign.',
    segmentName: 'Repeat Buyers',
  },
];

const getLeadConversionRate = async (storeId?: number) => {
  const [totalLeads, wonLeads] = await Promise.all([
    prisma.lead.count({
      where: {
        isActive: true,
        createdAt: { gte: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000) },
        ...(storeId
          ? {
              followUps: {
                some: { isActive: true, storeId },
              },
            }
          : {}),
      },
    }),
    prisma.lead.count({
      where: {
        isActive: true,
        status: 'WON',
        createdAt: { gte: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000) },
        ...(storeId
          ? {
              followUps: {
                some: { isActive: true, storeId },
              },
            }
          : {}),
      },
    }),
  ]);

  return totalLeads > 0 ? cap((wonLeads / totalLeads) * 100) : 0;
};

export async function generateCampaignRecommendations(input: {
  campaignContext?: Record<string, unknown>;
  storeId?: number;
}) {
  const candidates = buildCandidates(input.storeId);
  const baseConversion = await getLeadConversionRate(input.storeId);

  for (const candidate of candidates) {
    const preview = await previewFilterCount(candidate.criteria);
    candidate.estimatedReach = preview.count;
    candidate.recentConversionRate = candidate.segmentName.includes('Warm')
      ? cap(baseConversion + 8)
      : candidate.segmentName.includes('Repeat')
        ? cap(baseConversion + 4)
        : baseConversion;
    candidate.confidence = cap(
      candidate.confidence + (candidate.estimatedReach > 0 ? 5 : -20)
    );
  }

  const topSegments = candidates
    .sort((a, b) => {
      if (b.estimatedReach !== a.estimatedReach) {
        return b.estimatedReach - a.estimatedReach;
      }
      return b.confidence - a.confidence;
    })
    .slice(0, 3);

  await prisma.campaignRecommendation.create({
    data: {
      campaignContext: (input.campaignContext || {}) as Prisma.InputJsonValue,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      storeId: input.storeId,
      topSegments: topSegments as unknown as Prisma.InputJsonValue,
    },
  });

  return topSegments;
}
