import {
  LeadRecommendationPriority,
  LeadRecommendedAction,
  LeadRecommendationStatus,
  Prisma,
} from '@prisma/client';

import { prisma } from '../../configs/database';
import { createAdminTask } from '../adminTaskService';

export type NextBestAction = {
  confidence: number;
  payload?: Record<string, unknown>;
  priority: LeadRecommendationPriority;
  recommendedAction: LeadRecommendedAction;
};

export async function upsertLeadRecommendation(leadId: number, action: NextBestAction) {
  return prisma.$transaction(async tx => {
    await tx.leadRecommendation.updateMany({
      where: {
        leadId,
        status: LeadRecommendationStatus.OPEN,
      },
      data: {
        status: LeadRecommendationStatus.EXPIRED,
      },
    });

    return tx.leadRecommendation.create({
      data: {
        leadId,
        recommendedAction: action.recommendedAction,
        priority: action.priority,
        confidence: Math.max(0, Math.min(100, Math.round(action.confidence))),
        payload: (action.payload || {}) as Prisma.InputJsonValue,
      },
    });
  });
}

export async function getLeadRecommendations(leadId: number) {
  return prisma.leadRecommendation.findMany({
    where: { leadId },
    orderBy: { generatedAt: 'desc' },
    take: 20,
  });
}

export async function actOnLeadRecommendation(input: {
  action: 'CREATE_TASK' | 'DISMISS';
  actedById: number;
  assigneeId?: number;
  dueDate?: Date;
  leadId: number;
  note?: string;
  recommendationId: number;
  storeId?: number;
}) {
  const recommendation = await prisma.leadRecommendation.findUnique({
    where: { id: input.recommendationId },
    include: {
      lead: {
        include: {
          customer: {
            select: { id: true, name: true },
          },
        },
      },
    },
  });

  if (!recommendation || recommendation.leadId !== input.leadId) {
    throw new Error('Recommendation not found');
  }

  if (input.action === 'DISMISS') {
    return prisma.leadRecommendation.update({
      where: { id: input.recommendationId },
      data: {
        actedAt: new Date(),
        actedById: input.actedById,
        payload: {
          ...(recommendation.payload as object),
          dismissNote: input.note,
        } as Prisma.InputJsonValue,
        status: LeadRecommendationStatus.DISMISSED,
      },
    });
  }

  if (!input.storeId) {
    throw new Error('Store is required to create task');
  }

  const task = await createAdminTask({
    assignedToId: input.assigneeId,
    createdById: input.actedById,
    description:
      input.note ||
      `Lead #${input.leadId} (${recommendation.lead.customer.name}) recommended action: ${recommendation.recommendedAction}`,
    priority:
      recommendation.priority === LeadRecommendationPriority.HIGH
        ? 'HIGH'
        : recommendation.priority === LeadRecommendationPriority.LOW
          ? 'LOW'
          : 'MEDIUM',
    relatedEntity: 'LEAD_RECOMMENDATION',
    relatedId: recommendation.id,
    storeId: input.storeId,
    title: `Lead Action: ${recommendation.recommendedAction}`,
  });

  const updated = await prisma.leadRecommendation.update({
    where: { id: input.recommendationId },
    data: {
      actedAt: new Date(),
      actedById: input.actedById,
      payload: {
        ...(recommendation.payload as object),
        createdTaskId: task.id,
        note: input.note,
      } as Prisma.InputJsonValue,
      status: LeadRecommendationStatus.ACTED,
    },
  });

  return {
    recommendation: updated,
    task,
  };
}
