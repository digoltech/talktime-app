import { prisma } from '../../configs/database';
import { InventoryType, NotificationType } from '../../utils/constants';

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
  brand?: string;
  model?: string;
  color?: string;
  nextFollowUp?: string;
  storeId: number;
  createdById: number;
}

export async function createLeadService(data: CreateLeadInput) {
  return prisma.$transaction(async (tx) => {
    // 1. Create lead
    const lead = await tx.lead.create({
      data: {
        customerId: data.customerId,
        inventoryType: data.inventoryType,
        inventoryId: data.inventoryId,
        phoneVariantId: data.phoneVariantId,
        brand: data.brand,
        model: data.model,
        color: data.color,
        nextFollowUp: data.nextFollowUp ? new Date(data.nextFollowUp) : undefined,
        status: 'PENDING',
      },
    });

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
  page: number;
  limit: number;
  status?: string;
  storeId?: number;
  followUpDue?: boolean;
  search?: string;
}

export async function listLeadsService(query: ListLeadQuery) {
  const { page, limit, status, storeId, followUpDue, search } = query;
  const skip = (page - 1) * limit;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = {};

  if (status) {
    where.status = status;
  }

  if (storeId) {
    where.customer = {
      ...where.customer,
      sales: {
        some: { storeId },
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

  const [leads, total] = await Promise.all([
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

  return {
    leads,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}
