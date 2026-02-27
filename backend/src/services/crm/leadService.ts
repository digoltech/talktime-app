/* eslint-disable @typescript-eslint/no-explicit-any */
import { Prisma } from '@prisma/client';

import { prisma } from '../../configs/database';
import { InventoryType, NotificationType, PreferredPaymentMethod } from '../../utils/constants';

// interface CreateLeadInput {
//   customerId: number;

//   inventoryType?: keyof typeof InventoryType;
//   inventoryId?: number;

//   newPhoneId?: number;
//   phoneVariantId?: number;
//   otherInventoryId?: number;

//   brand?: string;
//   model?: string;
//   color?: string;
//   nextFollowUp?: Date;
// }

// export const leadService = {
//   async createLead(input: CreateLeadInput) {
//     return prisma.lead.create({
//       data: {
//         customerId: input.customerId,

//         inventoryType: input.inventoryType,
//         inventoryId: input.inventoryId,

//         newPhoneId: input.newPhoneId,
//         phoneVariantId: input.phoneVariantId,
//         otherInventoryId: input.otherInventoryId,

//         brand: input.brand,
//         model: input.model,
//         color: input.color,

//         nextFollowUp: input.nextFollowUp ?? null,
//         leadScore: 0,
//         status: 'PENDING',
//       },
//     });
//   },

//   async updateLeadScore(leadId: number, score: number) {
//     return prisma.lead.update({
//       where: { id: leadId },
//       data: { leadScore: score },
//     });
//   },

//   async markLeadWon(leadId: number) {
//     return prisma.lead.update({
//       where: { id: leadId },
//       data: { status: 'WON' },
//     });
//   },

//   async markLeadLost(leadId: number) {
//     return prisma.lead.update({
//       where: { id: leadId },
//       data: { status: 'LOST' },
//     });
//   },
// };

interface CreateLeadInput {
  customerId: number;
  inventoryType?: keyof typeof InventoryType;
  inventoryId?: number;
  phoneVariantId?: number;
  preferredPaymentMethod?: (typeof PreferredPaymentMethod)[keyof typeof PreferredPaymentMethod];
  preferredPaymentBank?: string;
  brand?: string;
  model?: string;
  color?: string;
  nextFollowUp?: string;
  storeId: number;
  createdById: number;
}

const isPreferredPaymentColumnMissing = (error: unknown): boolean => {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return (
      error.code === 'P2022' &&
      (String(error.message).includes('preferredPaymentMethod') ||
        String(error.message).includes('preferredPaymentBank'))
    );
  }
  return false;
};

export async function createLeadService(data: CreateLeadInput) {
  return prisma.$transaction(async (tx) => {
    let customer: {
      preferredPaymentMethod?: string | null;
      preferredPaymentBank?: string | null;
    } | null = null;
    try {
      customer = await tx.customer.findUnique({
        where: { id: data.customerId },
        select: { preferredPaymentMethod: true, preferredPaymentBank: true } as any,
      });
    } catch (error) {
      if (!isPreferredPaymentColumnMissing(error)) throw error;
    }

    // 1. Create lead
    const createData: any = {
      customerId: data.customerId,
      inventoryType: data.inventoryType,
      inventoryId: data.inventoryId,
      phoneVariantId: data.phoneVariantId,
      preferredPaymentMethod:
        data.preferredPaymentMethod ?? customer?.preferredPaymentMethod ?? undefined,
      preferredPaymentBank:
        data.preferredPaymentBank ?? customer?.preferredPaymentBank ?? undefined,
      brand: data.brand,
      model: data.model,
      color: data.color,
      nextFollowUp: data.nextFollowUp ? new Date(data.nextFollowUp) : undefined,
      status: 'PENDING',
    };

    let lead;
    try {
      lead = await tx.lead.create({ data: createData });
    } catch (error) {
      if (!isPreferredPaymentColumnMissing(error)) throw error;
      delete createData.preferredPaymentMethod;
      delete createData.preferredPaymentBank;
      lead = await tx.lead.create({ data: createData });
    }

    // 2. Log activity
    await tx.customerActivity.create({
      data: {
        customerId: data.customerId,
        activityType: 'LEAD_CREATED',
        entity: 'Lead',
        entityId: lead.id,
        description: 'New lead created via manual inquiry',
      },
    });

    // 3. Notify the user who created the lead
    await tx.notification.create({
      data: {
        userId: data.createdById,
        title: 'New lead created',
        message: 'A new lead has been assigned to you.',
        type: NotificationType.LEAD_CREATED,
        entity: 'Lead',
        entityId: lead.id,
      },
    });

    // 4. Auto-create follow-up if needed
    if (data.nextFollowUp) {
      await tx.followUp.create({
        data: {
          customerId: data.customerId,
          leadId: lead.id,
          createdById: data.createdById,
          assignedToId: data.createdById,
          followUpDate: new Date(data.nextFollowUp),
          storeId: data.storeId,
          status: 'PENDING',
          type: 'CALL',
        },
      });
    }

    return lead;
  });
}

interface ListLeadQuery {
  status?: string;
  preferredPaymentMethod?: (typeof PreferredPaymentMethod)[keyof typeof PreferredPaymentMethod];
  storeId?: number;
  followUpDue?: boolean;
  search?: string;
  inventoryType?: keyof typeof InventoryType;
  dateFrom?: string;
  dateTo?: string;
}

interface ListLeadsPaginatedQuery extends ListLeadQuery {
  page: number;
  limit: number;
}

const buildLeadWhere = (query: ListLeadQuery) => {
  const { status, preferredPaymentMethod, storeId, followUpDue, search, inventoryType, dateFrom, dateTo } =
    query;
  const where: any = {};

  if (status) {
    where.status = status;
  }
  if (preferredPaymentMethod) {
    where.preferredPaymentMethod = preferredPaymentMethod;
  }
  if (inventoryType) {
    where.inventoryType = inventoryType;
  }
  if (storeId) {
    where.followUps = {
      some: {
        storeId,
        isActive: true,
      },
    };
  }
  if (followUpDue) {
    where.nextFollowUp = {
      lte: new Date(),
    };
  }
  if (search) {
    where.OR = [
      { brand: { contains: search, mode: 'insensitive' } },
      { model: { contains: search, mode: 'insensitive' } },
      {
        customer: {
          name: { contains: search, mode: 'insensitive' },
        },
      },
      {
        customer: {
          phoneNumber: { contains: search },
        },
      },
    ];
  }
  if (dateFrom || dateTo) {
    where.createdAt = {
      ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
      ...(dateTo ? { lte: new Date(dateTo) } : {}),
    };
  }

  return where;
};

export async function listLeadsService(query: ListLeadsPaginatedQuery) {
  const { page, limit } = query;
  const skip = (page - 1) * limit;
  const where = buildLeadWhere(query);

  let leads;
  let total;
  try {
    [leads, total] = await Promise.all([
      prisma.lead.findMany({
        where,
        skip,
        take: limit,
        orderBy: {
          createdAt: 'desc',
        },
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              phoneNumber: true,
              city: true,
            },
          },
          followUps: {
            where: { status: 'PENDING' },
            orderBy: { followUpDate: 'asc' },
            take: 1,
          },
        },
      }),
      prisma.lead.count({ where }),
    ]);
  } catch (error) {
    if (!isPreferredPaymentColumnMissing(error)) throw error;
    delete where.preferredPaymentMethod;
    [leads, total] = await Promise.all([
      prisma.lead.findMany({
        where,
        skip,
        take: limit,
        orderBy: {
          createdAt: 'desc',
        },
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              phoneNumber: true,
              city: true,
            },
          },
          followUps: {
            where: { status: 'PENDING' },
            orderBy: { followUpDate: 'asc' },
            take: 1,
          },
        },
      }),
      prisma.lead.count({ where }),
    ]);
  }

  return {
    leads,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function listLeadsForExportService(query: ListLeadQuery) {
  const where = buildLeadWhere(query);
  let leads;

  try {
    leads = await prisma.lead.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            phoneNumber: true,
            city: true,
          },
        },
        followUps: {
          where: { isActive: true },
          select: { id: true, storeId: true, followUpDate: true, status: true },
          orderBy: { followUpDate: 'desc' },
        },
      },
    });
  } catch (error) {
    if (!isPreferredPaymentColumnMissing(error)) throw error;
    delete where.preferredPaymentMethod;
    leads = await prisma.lead.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            phoneNumber: true,
            city: true,
          },
        },
        followUps: {
          where: { isActive: true },
          select: { id: true, storeId: true, followUpDate: true, status: true },
          orderBy: { followUpDate: 'desc' },
        },
      },
    });
  }

  return leads;
}
