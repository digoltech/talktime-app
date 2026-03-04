import { prisma } from '../../configs/database';

const toPercent = (value: number, total: number) => (total > 0 ? Number(((value / total) * 100).toFixed(2)) : 0);

export async function getFunnelAnalytics(input: {
  dateFrom?: Date;
  dateTo?: Date;
  employeeId?: number;
  inventoryType?: string;
  paymentPref?: string;
  source?: string;
  storeId?: number;
}) {
  const leadWhere: any = {
    isActive: true,
  };

  if (input.inventoryType) {
    leadWhere.inventoryType = input.inventoryType;
  }

  if (input.paymentPref) {
    leadWhere.preferredPaymentMethod = input.paymentPref;
  }
  if (input.source) {
    leadWhere.leadSource = input.source;
  }

  if (input.dateFrom || input.dateTo) {
    leadWhere.createdAt = {
      ...(input.dateFrom ? { gte: input.dateFrom } : {}),
      ...(input.dateTo ? { lte: input.dateTo } : {}),
    };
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

  const leads = await prisma.lead.findMany({
    where: leadWhere,
    select: {
      id: true,
      status: true,
      preferredPaymentMethod: true,
      followUps: {
        where: { isActive: true },
        select: {
          assignedToId: true,
          storeId: true,
        },
      },
    },
  });

  const total = leads.length;
  const stageCounts = {
    PENDING: leads.filter(l => l.status === 'PENDING').length,
    INTERESTED: leads.filter(l => l.status === 'INTERESTED').length,
    NEGOTIATION: leads.filter(l => l.status === 'NEGOTIATION').length,
    WON: leads.filter(l => l.status === 'WON').length,
    LOST: leads.filter(l => ['LOST', 'CANCELLED', 'CLOSED'].includes(l.status)).length,
  };

  const stagePercentages = {
    INTERESTED_FROM_PENDING: toPercent(stageCounts.INTERESTED, stageCounts.PENDING || total),
    NEGOTIATION_FROM_INTERESTED: toPercent(stageCounts.NEGOTIATION, stageCounts.INTERESTED),
    WON_FROM_NEGOTIATION: toPercent(stageCounts.WON, stageCounts.NEGOTIATION),
    WON_FROM_TOTAL: toPercent(stageCounts.WON, total),
  };

  const periodMs = input.dateFrom && input.dateTo ? input.dateTo.getTime() - input.dateFrom.getTime() : 0;
  const previousDateFrom = periodMs > 0 && input.dateFrom ? new Date(input.dateFrom.getTime() - periodMs) : undefined;
  const previousDateTo = input.dateFrom;

  const previousCount = previousDateFrom && previousDateTo
    ? await prisma.lead.count({
        where: {
          ...leadWhere,
          createdAt: {
            gte: previousDateFrom,
            lt: previousDateTo,
          },
        },
      })
    : null;

  const paymentBreakdown = leads.reduce<Record<string, number>>((acc, lead) => {
    const key = lead.preferredPaymentMethod || 'UNKNOWN';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const employeeBreakdown = leads.reduce<Record<string, number>>((acc, lead) => {
    for (const followUp of lead.followUps) {
      if (!followUp.assignedToId) continue;
      const key = String(followUp.assignedToId);
      acc[key] = (acc[key] || 0) + 1;
    }
    return acc;
  }, {});

  const storeBreakdown = leads.reduce<Record<string, number>>((acc, lead) => {
    for (const followUp of lead.followUps) {
      if (!followUp.storeId) continue;
      const key = String(followUp.storeId);
      acc[key] = (acc[key] || 0) + 1;
    }
    return acc;
  }, {});

  return {
    breakdown: {
      employee: employeeBreakdown,
      paymentPreference: paymentBreakdown,
      store: storeBreakdown,
    },
    dropOff: {
      interestedToNegotiationDrop: stageCounts.INTERESTED - stageCounts.NEGOTIATION,
      pendingToInterestedDrop: stageCounts.PENDING - stageCounts.INTERESTED,
    },
    stageCounts,
    stagePercentages,
    total,
    trendVsPreviousPeriod:
      previousCount === null
        ? null
        : {
            absolute: total - previousCount,
            percent: toPercent(total - previousCount, previousCount || 1),
            previousCount,
          },
  };
}
