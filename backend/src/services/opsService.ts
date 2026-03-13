import { ExportJobStatus, TaskPriority, TaskStatus } from '@prisma/client';

import { prisma } from '../configs/database';
import { createAdminTask } from './adminTaskService';
import { logActivity } from './auditService';

type OpsUser = {
  id: number;
  role: string;
  storeId?: number | null;
};

type OpsRules = {
  campaignDraftHours: number;
  discountApprovalHours: number;
  followUpEscalationMinutes: number;
  leadResponseHours: number;
  reservationExpiringHours: number;
  retentionDueHours: number;
  staleLeadHours: number;
};

const DEFAULT_RULES: OpsRules = {
  campaignDraftHours: 24,
  discountApprovalHours: 4,
  followUpEscalationMinutes: 30,
  leadResponseHours: 4,
  reservationExpiringHours: 12,
  retentionDueHours: 24,
  staleLeadHours: 24,
};

const priorityWeight: Record<string, number> = {
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

const toDate = (value?: Date | string | null) => (value ? new Date(value) : null);
const subtractHours = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000);
const subtractMinutes = (minutes: number) => new Date(Date.now() - minutes * 60 * 1000);
const addHours = (hours: number) => new Date(Date.now() + hours * 60 * 60 * 1000);

const normalizeRules = (value: unknown): OpsRules => ({
  ...DEFAULT_RULES,
  ...(value && typeof value === 'object' ? (value as Partial<OpsRules>) : {}),
});

const resolvePriority = (item: { dueAt?: Date | null; priority?: string | null; type: string }) => {
  if (item.priority && priorityWeight[item.priority]) return item.priority;
  if (item.dueAt && item.dueAt.getTime() < Date.now()) return 'HIGH';
  if (['DISCOUNT_APPROVAL', 'MISSED_FOLLOW_UP', 'STALE_LEAD', 'WAITLIST_MATCH'].includes(item.type)) return 'HIGH';
  return 'MEDIUM';
};

export const getOpsRulesForStore = async (storeId?: number | null) => {
  const scoped = storeId
    ? await prisma.cRMRuleConfig.findFirst({
        where: { isActive: true, scopeType: 'STORE', storeId },
        orderBy: { updatedAt: 'desc' },
      })
    : null;

  const globalConfig = await prisma.cRMRuleConfig.findFirst({
    where: { isActive: true, scopeType: 'GLOBAL' },
    orderBy: { updatedAt: 'desc' },
  });

  return {
    configId: scoped?.id || globalConfig?.id || null,
    rules: normalizeRules(scoped?.thresholds || globalConfig?.thresholds),
  };
};

export const updateOpsRulesForStore = async ({
  createdById,
  rules,
  storeId,
}: {
  createdById: number;
  rules: Partial<OpsRules>;
  storeId?: number | null;
}) => {
  const mergedRules = normalizeRules(rules);
  const scopeType = storeId ? 'STORE' : 'GLOBAL';

  const existing = await prisma.cRMRuleConfig.findFirst({
    where: { isActive: true, scopeType, storeId: storeId ?? null },
    orderBy: { updatedAt: 'desc' },
  });

  if (existing) {
    return prisma.cRMRuleConfig.update({
      where: { id: existing.id },
      data: {
        thresholds: mergedRules,
        version: existing.version + 1,
      },
    });
  }

  return prisma.cRMRuleConfig.create({
    data: {
      scopeType,
      storeId: storeId ?? null,
      createdById,
      thresholds: mergedRules,
      weights: {},
    },
  });
};

const createActionItem = (input: Record<string, unknown>) => {
  const dueAt = toDate(input.dueAt as Date | string | null | undefined);
  const priority = resolvePriority({
    dueAt,
    priority: (input.priority as string | null | undefined) || null,
    type: String(input.type || 'INFO'),
  });

  return {
    ...input,
    dueAt: dueAt ? dueAt.toISOString() : null,
    priority,
  };
};

export const buildActionCenter = async (user: OpsUser) => {
  const { rules } = await getOpsRulesForStore(user.storeId);
  const isManagerScope = user.role === 'ADMIN' || user.role === 'STORE_MANAGER';

  const [notifications, followUps, tasks, discountRequests, exportJobs, staleLeads, draftCampaigns, reservations, journeys, waitlistMatches] =
    await Promise.all([
      prisma.notification.findMany({
        where: { userId: user.id, isActive: true, read: false },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      prisma.followUp.findMany({
        where: {
          isActive: true,
          status: { in: ['PENDING', 'MISSED'] },
          ...(user.storeId ? { storeId: user.storeId } : {}),
          ...(isManagerScope ? {} : { assignedToId: user.id }),
        },
        include: {
          customer: { select: { id: true, name: true, phoneNumber: true } },
          assignedTo: { select: { id: true, name: true } },
          lead: { select: { id: true } },
        },
        orderBy: { followUpDate: 'asc' },
        take: 20,
      }),
      prisma.task.findMany({
        where: {
          isActive: true,
          status: { in: [TaskStatus.PENDING, TaskStatus.IN_PROGRESS] },
          ...(user.storeId ? { storeId: user.storeId } : {}),
          ...(isManagerScope ? {} : { assignedToId: user.id }),
        },
        include: {
          assignedTo: { select: { id: true, name: true } },
        },
        orderBy: [{ priority: 'desc' }, { dueDate: 'asc' }, { createdAt: 'desc' }],
        take: 20,
      }),
      isManagerScope && user.storeId
        ? prisma.discountRequest.findMany({
            where: {
              isActive: true,
              storeId: user.storeId,
              status: { in: ['PENDING', 'MODIFIED'] },
            },
            include: {
              employee: { select: { id: true, name: true } },
              store: { select: { id: true, name: true } },
            },
            orderBy: { createdAt: 'asc' },
            take: 20,
          })
        : Promise.resolve([]),
      prisma.exportJob.findMany({
        where: {
          userId: user.id,
          status: ExportJobStatus.FAILED,
        },
        orderBy: { updatedAt: 'desc' },
        take: 10,
      }),
      prisma.lead.findMany({
        where: {
          isActive: true,
          status: { notIn: ['WON', 'LOST'] },
          updatedAt: { lte: subtractHours(rules.staleLeadHours) },
          ...(user.storeId ? { followUps: { some: { storeId: user.storeId, isActive: true } } } : {}),
          ...(isManagerScope ? {} : { ownerId: user.id }),
        },
        include: {
          customer: { select: { id: true, name: true, phoneNumber: true } },
          owner: { select: { id: true, name: true } },
        },
        orderBy: { updatedAt: 'asc' },
        take: 20,
      }),
      isManagerScope && user.storeId
        ? prisma.campaign.findMany({
            where: {
              isActive: true,
              storeId: user.storeId,
              status: 'DRAFT',
              createdAt: { lte: subtractHours(rules.campaignDraftHours) },
            },
            include: {
              createdBy: { select: { id: true, name: true } },
            },
            orderBy: { createdAt: 'asc' },
            take: 10,
          })
        : Promise.resolve([]),
      prisma.inventoryReservation.findMany({
        where: {
          isActive: true,
          status: 'ACTIVE',
          reservedUntil: { lte: addHours(rules.reservationExpiringHours) },
          ...(user.storeId ? { storeId: user.storeId } : {}),
          ...(isManagerScope ? {} : { createdById: user.id }),
        },
        include: {
          customer: { select: { id: true, name: true, phoneNumber: true } },
          lead: { select: { id: true } },
        },
        orderBy: { reservedUntil: 'asc' },
        take: 20,
      }),
      prisma.customerJourney.findMany({
        where: {
          isActive: true,
          status: 'PENDING',
          scheduledFor: { lte: addHours(rules.retentionDueHours) },
          ...(user.storeId ? { storeId: user.storeId } : {}),
        },
        include: {
          customer: { select: { id: true, name: true, phoneNumber: true } },
          sale: { select: { id: true } },
        },
        orderBy: { scheduledFor: 'asc' },
        take: 20,
      }),
      prisma.inventoryWaitlist.findMany({
        where: {
          isActive: true,
          status: 'WAITING',
          ...(user.storeId ? { storeId: user.storeId } : {}),
        },
        include: {
          customer: { select: { id: true, name: true, phoneNumber: true } },
          lead: { select: { id: true } },
        },
        orderBy: { createdAt: 'asc' },
        take: 30,
      }),
    ]);

  const now = Date.now();
  const items = [
    ...notifications.map(notification =>
      createActionItem({
        id: `notification-${notification.id}`,
        type: 'NOTIFICATION',
        entityType: notification.entity || 'Notification',
        entityId: notification.entityId || notification.id,
        title: notification.title,
        message: notification.message,
        dueAt: notification.createdAt,
        cta: 'OPEN',
        owner: { id: user.id },
        storeId: user.storeId || null,
      }),
    ),
    ...followUps.map(followUp =>
      createActionItem({
        id: `followup-${followUp.id}`,
        type: followUp.status === 'MISSED' ? 'MISSED_FOLLOW_UP' : 'OVERDUE_FOLLOW_UP',
        entityType: 'FollowUp',
        entityId: followUp.id,
        title: `${followUp.customer.name} follow-up`,
        message: followUp.note || `Follow-up due for ${followUp.customer.name}`,
        dueAt: followUp.followUpDate,
        cta: 'SCHEDULE',
        owner: followUp.assignedTo || null,
        storeId: followUp.storeId,
        contactPhone: followUp.customer.phoneNumber,
        meta: {
          customerId: followUp.customerId,
          leadId: followUp.leadId,
          overdue: new Date(followUp.followUpDate).getTime() < now,
        },
      }),
    ),
    ...tasks.map(task =>
      createActionItem({
        id: `task-${task.id}`,
        type: 'TASK',
        entityType: task.relatedEntity || 'Task',
        entityId: task.relatedId || task.id,
        title: task.title,
        message: task.description || 'Task requires attention',
        dueAt: task.dueDate || task.createdAt,
        cta: 'OPEN',
        owner: task.assignedTo || null,
        storeId: task.storeId || null,
        priority: task.priority,
      }),
    ),
    ...discountRequests.map(discount =>
      createActionItem({
        id: `discount-${discount.id}`,
        type: 'DISCOUNT_APPROVAL',
        entityType: 'DiscountRequest',
        entityId: discount.id,
        title: `Discount approval for ${discount.customerName || 'customer'}`,
        message: `${discount.employee.name} requested ${discount.requestedPrice.toString()}`,
        dueAt: discount.createdAt,
        cta: 'APPROVE',
        storeId: discount.storeId,
        owner: discount.employee,
      }),
    ),
    ...exportJobs.map(job =>
      createActionItem({
        id: `export-${job.id}`,
        type: 'EXPORT_RETRY',
        entityType: 'ExportJob',
        entityId: job.id,
        title: `${job.type} export failed`,
        message: job.error || 'Retry export job',
        dueAt: job.updatedAt,
        cta: 'RETRY',
        storeId: user.storeId || null,
      }),
    ),
    ...staleLeads.map(lead =>
      createActionItem({
        id: `lead-${lead.id}`,
        type: 'STALE_LEAD',
        entityType: 'Lead',
        entityId: lead.id,
        title: `${lead.customer.name} has gone stale`,
        message: `${lead.brand || 'Lead'} ${lead.model || ''}`.trim() || 'Lead needs action',
        dueAt: lead.updatedAt,
        cta: 'OPEN',
        owner: lead.owner || null,
        storeId: user.storeId || null,
        contactPhone: lead.customer.phoneNumber,
      }),
    ),
    ...draftCampaigns.map(campaign =>
      createActionItem({
        id: `campaign-${campaign.id}`,
        type: 'CAMPAIGN_REVIEW',
        entityType: 'Campaign',
        entityId: campaign.id,
        title: `${campaign.title} is still draft`,
        message: 'Campaign draft needs review or send action',
        dueAt: campaign.createdAt,
        cta: 'OPEN',
        owner: campaign.createdBy,
        storeId: campaign.storeId,
      }),
    ),
    ...reservations.map(reservation =>
      createActionItem({
        id: `reservation-${reservation.id}`,
        type: 'RESERVATION_EXPIRING',
        entityType: 'InventoryReservation',
        entityId: reservation.id,
        title: `Reservation expiring for ${reservation.customer.name}`,
        message: reservation.note || 'Reservation requires renewal or conversion',
        dueAt: reservation.reservedUntil,
        cta: 'OPEN',
        storeId: reservation.storeId,
        contactPhone: reservation.customer.phoneNumber,
        meta: { leadId: reservation.leadId },
      }),
    ),
    ...journeys.map(journey =>
      createActionItem({
        id: `journey-${journey.id}`,
        type: 'RETENTION_DUE',
        entityType: 'CustomerJourney',
        entityId: journey.id,
        title: `${journey.journeyType.replace(/_/g, ' ')} for ${journey.customer.name}`,
        message: 'Retention touchpoint is due',
        dueAt: journey.scheduledFor || journey.createdAt,
        cta: 'OPEN',
        storeId: journey.storeId || null,
        contactPhone: journey.customer.phoneNumber,
        meta: { customerId: journey.customerId, saleId: journey.saleId },
      }),
    ),
  ];

  for (const entry of waitlistMatches) {
    const matchingPhoneVariant = await prisma.phoneVariant.findFirst({
      where: {
        isActive: true,
        stock: { gt: 0 },
        newPhone: {
          isActive: true,
          availability: true,
          storeId: entry.storeId,
          ...(entry.brand ? { brand: { contains: entry.brand, mode: 'insensitive' } } : {}),
          ...(entry.model ? { model: { contains: entry.model, mode: 'insensitive' } } : {}),
        },
      },
      include: { newPhone: true },
    });

    if (matchingPhoneVariant) {
      items.push(
        createActionItem({
          id: `waitlist-${entry.id}`,
          type: 'WAITLIST_MATCH',
          entityType: 'InventoryWaitlist',
          entityId: entry.id,
          title: `${entry.customer.name} has a stock match`,
          message: `${matchingPhoneVariant.newPhone.brand} ${matchingPhoneVariant.newPhone.model} is available`,
          dueAt: entry.createdAt,
          cta: 'OPEN',
          storeId: entry.storeId,
          contactPhone: entry.customer.phoneNumber,
          meta: {
            leadId: entry.leadId,
            matchedInventoryId: matchingPhoneVariant.newPhoneId,
            matchedPhoneVariantId: matchingPhoneVariant.id,
          },
        }),
      );
    }
  }

  const sorted = items.sort((a, b) => {
    const priorityDiff = priorityWeight[String(b.priority)] - priorityWeight[String(a.priority)];
    if (priorityDiff !== 0) return priorityDiff;
    const aDue = a.dueAt ? new Date(String(a.dueAt)).getTime() : 0;
    const bDue = b.dueAt ? new Date(String(b.dueAt)).getTime() : 0;
    return aDue - bDue;
  });

  return {
    items: sorted,
    counts: {
      high: sorted.filter(item => item.priority === 'HIGH').length,
      total: sorted.length,
      unreadNotifications: notifications.length,
    },
    rules,
  };
};

const createNotificationIfMissing = async ({
  entity,
  entityId,
  message,
  title,
  type,
  userId,
}: {
  entity: string;
  entityId: number;
  message: string;
  title: string;
  type: string;
  userId: number;
}) => {
  const existing = await prisma.notification.findFirst({
    where: { userId, entity, entityId, type, read: false, isActive: true },
  });

  if (!existing) {
    await prisma.notification.create({
      data: { userId, entity, entityId, type, title, message },
    });
  }
};

export const runOpsAutomation = async (user: OpsUser) => {
  const { rules } = await getOpsRulesForStore(user.storeId);
  const summary = {
    escalatedDiscountRequests: 0,
    escalatedFollowUps: 0,
    escalatedLeads: 0,
    retentionJourneysQueued: 0,
    staleCampaignsFlagged: 0,
  };

  const managerUsers =
    user.storeId
      ? await prisma.user.findMany({
          where: { storeId: user.storeId, role: { in: ['ADMIN', 'STORE_MANAGER'] }, isActive: true },
          select: { id: true },
        })
      : [];

  const leadCutoff = subtractHours(rules.leadResponseHours);
  const staleLeads = await prisma.lead.findMany({
    where: {
      isActive: true,
      status: { notIn: ['WON', 'LOST'] },
      updatedAt: { lte: leadCutoff },
      ...(user.storeId ? { followUps: { some: { storeId: user.storeId, isActive: true } } } : {}),
    },
    include: {
      customer: true,
      owner: true,
    },
    take: 50,
  });

  for (const lead of staleLeads) {
    const ownerId = lead.ownerId || user.id;
    await createNotificationIfMissing({
      entity: 'Lead',
      entityId: lead.id,
      message: `${lead.customer.name} has not been updated within SLA.`,
      title: 'Lead response SLA missed',
      type: 'LEAD_CREATED',
      userId: ownerId,
    });
    if (managerUsers.length) {
      await createAdminTask({
        title: 'Lead response SLA breached',
        description: `Lead #${lead.id} for ${lead.customer.name} is stale and needs manager attention.`,
        priority: TaskPriority.HIGH,
        storeId: user.storeId || 0,
        createdById: user.id,
        relatedEntity: 'LEAD',
        relatedId: lead.id,
      });
    }
    await logActivity({
      action: 'OPS_LEAD_ESCALATED',
      entity: 'Lead',
      entityId: lead.id,
      userId: user.id,
      storeId: user.storeId || undefined,
      priority: TaskPriority.HIGH,
      details: { thresholdHours: rules.leadResponseHours },
    });
    summary.escalatedLeads += 1;
  }

  const followUpCutoff = subtractMinutes(rules.followUpEscalationMinutes);
  const overdueFollowUps = await prisma.followUp.findMany({
    where: {
      isActive: true,
      status: 'MISSED',
      updatedAt: { lte: followUpCutoff },
      ...(user.storeId ? { storeId: user.storeId } : {}),
    },
    include: { customer: true, assignedTo: true },
    take: 50,
  });

  for (const followUp of overdueFollowUps) {
    if (followUp.assignedToId) {
      await createNotificationIfMissing({
        entity: 'FollowUp',
        entityId: followUp.id,
        message: `Follow-up with ${followUp.customer.name} missed SLA.`,
        title: 'Follow-up escalation',
        type: 'FOLLOW_UP_OVERDUE',
        userId: followUp.assignedToId,
      });
    }
    if (managerUsers.length) {
      await createAdminTask({
        title: 'Follow-up SLA breached',
        description: `Missed follow-up #${followUp.id} for ${followUp.customer.name}.`,
        priority: TaskPriority.HIGH,
        storeId: followUp.storeId,
        createdById: user.id,
        relatedEntity: 'FOLLOW_UP',
        relatedId: followUp.id,
        assignedToId: managerUsers[0]?.id,
      });
    }
    summary.escalatedFollowUps += 1;
  }

  const approvalCutoff = subtractHours(rules.discountApprovalHours);
  const oldDiscounts = await prisma.discountRequest.findMany({
    where: {
      isActive: true,
      status: 'PENDING',
      createdAt: { lte: approvalCutoff },
      ...(user.storeId ? { storeId: user.storeId } : {}),
    },
    include: { employee: true },
    take: 50,
  });

  for (const request of oldDiscounts) {
    for (const manager of managerUsers) {
      await createNotificationIfMissing({
        entity: 'DiscountRequest',
        entityId: request.id,
        message: `Discount request #${request.id} is waiting for approval.`,
        title: 'Discount approval overdue',
        type: 'DISCOUNT_REQUEST',
        userId: manager.id,
      });
    }
    summary.escalatedDiscountRequests += 1;
  }

  const staleCampaignCutoff = subtractHours(rules.campaignDraftHours);
  const staleCampaigns = await prisma.campaign.findMany({
    where: {
      isActive: true,
      status: 'DRAFT',
      createdAt: { lte: staleCampaignCutoff },
      ...(user.storeId ? { storeId: user.storeId } : {}),
    },
    include: { createdBy: true },
    take: 50,
  });

  for (const campaign of staleCampaigns) {
    if (campaign.createdById) {
      await createNotificationIfMissing({
        entity: 'Campaign',
        entityId: campaign.id,
        message: `${campaign.title} is still draft beyond SLA.`,
        title: 'Campaign review needed',
        type: 'TASK_UPDATED',
        userId: campaign.createdById,
      });
    }
    summary.staleCampaignsFlagged += 1;
  }

  const dueJourneys = await prisma.customerJourney.findMany({
    where: {
      isActive: true,
      status: 'PENDING',
      scheduledFor: { lte: addHours(rules.retentionDueHours) },
      ...(user.storeId ? { storeId: user.storeId } : {}),
    },
    include: { customer: true },
    take: 50,
  });

  for (const journey of dueJourneys) {
    if (managerUsers[0]?.id) {
      await createNotificationIfMissing({
        entity: 'CustomerJourney',
        entityId: journey.id,
        message: `${journey.journeyType} is due for ${journey.customer.name}.`,
        title: 'Retention journey due',
        type: 'TASK_UPDATED',
        userId: managerUsers[0].id,
      });
    }
    summary.retentionJourneysQueued += 1;
  }

  return summary;
};
