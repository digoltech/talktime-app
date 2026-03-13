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
  customerId?: number;
  customer?: {
    name: string;
    phoneNumber: string;
    email?: string;
    address?: string;
    pinCode?: string;
    city?: string;
    district?: string;
    state?: string;
    country?: string;
    preferredPaymentMethod?: (typeof PreferredPaymentMethod)[keyof typeof PreferredPaymentMethod];
    preferredPaymentBank?: string;
  };
  leadSource: LeadSource;
  pipelineStage?: LeadPipelineStage;
  ownerId?: number;
  inventoryType?: keyof typeof InventoryType;
  inventoryId?: number;
  phoneVariantId?: number;
  preferredPaymentMethod?: (typeof PreferredPaymentMethod)[keyof typeof PreferredPaymentMethod];
  preferredPaymentBank?: string;
  brand?: string;
  model?: string;
  color?: string;
  budgetMin?: number;
  budgetMax?: number;
  budgetNotes?: string;
  winReason?: string;
  lossReason?: string;
  purchaseTimeline?: PurchaseTimeline;
  isDecisionMaker?: boolean;
  qualificationNotes?: string;
  nextFollowUp?: string;
  storeId: number;
  createdById: number;
}

type LeadSource =
  | 'WEBSITE_FORM'
  | 'WHATSAPP_MESSAGE'
  | 'INSTAGRAM_DM'
  | 'FACEBOOK_AD'
  | 'GOOGLE_LEADS'
  | 'FACEBOOK_META_LEADS'
  | 'PHONE_CALL'
  | 'WALK_IN_ENTRY'
  | 'REFERRAL';

type LeadPipelineStage =
  | 'NEW_LEAD'
  | 'CONTACTED'
  | 'INTERESTED'
  | 'QUALIFIED'
  | 'PROPOSAL_SENT'
  | 'WON'
  | 'LOST';

type PurchaseTimeline =
  | 'IMMEDIATE'
  | 'WITHIN_7_DAYS'
  | 'WITHIN_30_DAYS'
  | 'WITHIN_90_DAYS'
  | 'EXPLORING'
  | 'UNKNOWN';

const LEGACY_TO_PIPELINE: Record<string, LeadPipelineStage> = {
  PENDING: 'NEW_LEAD',
  NEW_LEAD: 'NEW_LEAD',
  CONTACTED: 'CONTACTED',
  INTERESTED: 'INTERESTED',
  NEGOTIATION: 'QUALIFIED',
  QUALIFIED: 'QUALIFIED',
  PROPOSAL_SENT: 'PROPOSAL_SENT',
  WON: 'WON',
  LOST: 'LOST',
};

const normalizePhone = (value: string | undefined | null) => {
  if (!value) return '';
  const cleaned = String(value).replace(/[^\d]/g, '');
  return cleaned.length > 10 ? cleaned.slice(-10) : cleaned;
};

const toPipelineStage = (value?: string | null): LeadPipelineStage => {
  if (!value) return 'NEW_LEAD';
  return LEGACY_TO_PIPELINE[value] || (value as LeadPipelineStage);
};

const pickMissingCustomerFields = (existing: Record<string, any>, incoming: Record<string, any>) => {
  const updates: Record<string, unknown> = {};

  Object.entries(incoming).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') {
      return;
    }

    const current = existing[key];
    if (current === undefined || current === null || current === '') {
      updates[key] = value;
    }
  });

  return updates;
};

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
    let customerRecord: Record<string, any> | null = null;
    let customerId = data.customerId;

    if (customerId) {
      try {
        customerRecord = await tx.customer.findUnique({
          where: { id: customerId },
          select: {
            id: true,
            name: true,
            phoneNumber: true,
            email: true,
            address: true,
            pinCode: true,
            city: true,
            district: true,
            state: true,
            country: true,
            preferredPaymentMethod: true,
            preferredPaymentBank: true,
          } as any,
        });
      } catch (error) {
        if (!isPreferredPaymentColumnMissing(error)) throw error;
        customerRecord = await tx.customer.findUnique({
          where: { id: customerId },
          select: {
            id: true,
            name: true,
            phoneNumber: true,
            email: true,
            address: true,
            pinCode: true,
            city: true,
            district: true,
            state: true,
            country: true,
          } as any,
        });
      }

      if (!customerRecord) {
        throw new Error('Customer not found');
      }
    } else if (data.customer) {
      const normalizedPhone = normalizePhone(data.customer.phoneNumber);
      if (!normalizedPhone) {
        throw new Error('Customer phone number is required');
      }

      try {
        customerRecord = await tx.customer.findUnique({
          where: { phoneNumber: normalizedPhone },
          select: {
            id: true,
            name: true,
            phoneNumber: true,
            email: true,
            address: true,
            pinCode: true,
            city: true,
            district: true,
            state: true,
            country: true,
            preferredPaymentMethod: true,
            preferredPaymentBank: true,
          } as any,
        });
      } catch (error) {
        if (!isPreferredPaymentColumnMissing(error)) throw error;
        customerRecord = await tx.customer.findUnique({
          where: { phoneNumber: normalizedPhone },
          select: {
            id: true,
            name: true,
            phoneNumber: true,
            email: true,
            address: true,
            pinCode: true,
            city: true,
            district: true,
            state: true,
            country: true,
          } as any,
        });
      }

      if (customerRecord) {
        const mergeData = pickMissingCustomerFields(customerRecord, {
          name: data.customer.name,
          phoneNumber: normalizedPhone,
          email: data.customer.email,
          address: data.customer.address,
          pinCode: data.customer.pinCode,
          city: data.customer.city,
          district: data.customer.district,
          state: data.customer.state,
          country: data.customer.country,
          preferredPaymentMethod: data.customer.preferredPaymentMethod,
          preferredPaymentBank: data.customer.preferredPaymentBank,
        });

        if (Object.keys(mergeData).length > 0) {
          try {
            customerRecord = await tx.customer.update({
              where: { id: customerRecord.id },
              data: mergeData as any,
            });
          } catch (error) {
            if (!isPreferredPaymentColumnMissing(error)) throw error;
            delete mergeData.preferredPaymentMethod;
            delete mergeData.preferredPaymentBank;
            customerRecord = await tx.customer.update({
              where: { id: customerRecord.id },
              data: mergeData as any,
            });
          }
        }

        await tx.customerActivity.create({
          data: {
            customerId: customerRecord.id,
            activityType: 'LEAD_CONTACT_MERGED',
            entity: 'Customer',
            entityId: customerRecord.id,
            description: 'Merged incoming lead data into existing contact',
          },
        });
      } else {
        try {
          customerRecord = await tx.customer.create({
            data: {
              name: data.customer.name,
              phoneNumber: normalizedPhone,
              email: data.customer.email,
              address: data.customer.address,
              pinCode: data.customer.pinCode,
              city: data.customer.city,
              district: data.customer.district,
              state: data.customer.state,
              country: data.customer.country,
              preferredPaymentMethod: data.customer.preferredPaymentMethod,
              preferredPaymentBank: data.customer.preferredPaymentBank,
            } as any,
          });
        } catch (error) {
          if (!isPreferredPaymentColumnMissing(error)) throw error;
          customerRecord = await tx.customer.create({
            data: {
              name: data.customer.name,
              phoneNumber: normalizedPhone,
              email: data.customer.email,
              address: data.customer.address,
              pinCode: data.customer.pinCode,
              city: data.customer.city,
              district: data.customer.district,
              state: data.customer.state,
              country: data.customer.country,
            } as any,
          });
        }

        await tx.customerActivity.create({
          data: {
            customerId: customerRecord.id,
            activityType: 'LEAD_CONTACT_CREATED',
            entity: 'Customer',
            entityId: customerRecord.id,
            description: 'Created contact record from lead intake',
          },
        });
      }

      customerId = customerRecord.id;
    }

    if (!customerId) {
      throw new Error('Customer is required');
    }

    const ownerId = data.ownerId ?? data.createdById;
    const pipelineStage = toPipelineStage(data.pipelineStage);

    const createData: any = {
      customerId,
      leadSource: data.leadSource,
      pipelineStage,
      ownerId,
      inventoryType: data.inventoryType,
      inventoryId: data.inventoryId,
      phoneVariantId: data.phoneVariantId,
      preferredPaymentMethod:
        data.preferredPaymentMethod ?? customerRecord?.preferredPaymentMethod ?? undefined,
      preferredPaymentBank:
        data.preferredPaymentBank ?? customerRecord?.preferredPaymentBank ?? undefined,
      brand: data.brand,
      model: data.model,
      color: data.color,
      budgetMin: data.budgetMin,
      budgetMax: data.budgetMax,
      budgetNotes: data.budgetNotes,
      winReason: data.winReason,
      lossReason: data.lossReason,
      purchaseTimeline: data.purchaseTimeline,
      isDecisionMaker: data.isDecisionMaker,
      qualificationNotes: data.qualificationNotes,
      nextFollowUp: data.nextFollowUp ? new Date(data.nextFollowUp) : undefined,
      status: pipelineStage,
      contactedAt: pipelineStage === 'CONTACTED' ? new Date() : undefined,
      qualifiedAt: pipelineStage === 'QUALIFIED' ? new Date() : undefined,
      proposalSentAt: pipelineStage === 'PROPOSAL_SENT' ? new Date() : undefined,
      wonAt: pipelineStage === 'WON' ? new Date() : undefined,
      lostAt: pipelineStage === 'LOST' ? new Date() : undefined,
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
        customerId,
        activityType: 'LEAD_CREATED',
        entity: 'Lead',
        entityId: lead.id,
        description: `New lead created via ${data.leadSource.replace(/_/g, ' ').toLowerCase()}`,
      },
    });

    // 3. Notify the user who created the lead
    await tx.notification.create({
      data: {
        userId: ownerId,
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
          customerId,
          leadId: lead.id,
          createdById: data.createdById,
          assignedToId: ownerId,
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
  leadSource?: LeadSource;
  pipelineStage?: LeadPipelineStage;
  ownerId?: number;
  preferredPaymentMethod?: (typeof PreferredPaymentMethod)[keyof typeof PreferredPaymentMethod];
  storeId?: number;
  followUpDue?: boolean;
  overdueOnly?: boolean;
  unassignedOnly?: boolean;
  isDecisionMaker?: boolean;
  purchaseTimeline?: PurchaseTimeline;
  budgetQualified?: boolean;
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
  const {
    status,
    leadSource,
    pipelineStage,
    ownerId,
    preferredPaymentMethod,
    storeId,
    followUpDue,
    overdueOnly,
    unassignedOnly,
    isDecisionMaker,
    purchaseTimeline,
    budgetQualified,
    search,
    inventoryType,
    dateFrom,
    dateTo,
  } =
    query;
  const where: any = { isActive: true };

  if (status) {
    where.status = toPipelineStage(status);
  }
  if (leadSource) {
    where.leadSource = leadSource;
  }
  if (pipelineStage) {
    where.pipelineStage = pipelineStage;
  }
  if (ownerId) {
    where.ownerId = ownerId;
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
  if (overdueOnly) {
    where.nextFollowUp = {
      ...(where.nextFollowUp || {}),
      lte: new Date(),
    };
    where.NOT = [{ status: { in: ['WON', 'LOST'] } }];
  }
  if (unassignedOnly) {
    where.ownerId = null;
  }
  if (typeof isDecisionMaker === 'boolean') {
    where.isDecisionMaker = isDecisionMaker;
  }
  if (purchaseTimeline) {
    where.purchaseTimeline = purchaseTimeline;
  }
  if (typeof budgetQualified === 'boolean') {
    if (budgetQualified) {
      where.OR = [
        ...(where.OR || []),
        { budgetMin: { not: null } },
        { budgetMax: { not: null } },
      ];
    } else {
      where.AND = [
        ...(where.AND || []),
        { budgetMin: null },
        { budgetMax: null },
      ];
    }
  }
  if (search) {
    where.OR = [
      ...(where.OR || []),
      { brand: { contains: search, mode: 'insensitive' } },
      { model: { contains: search, mode: 'insensitive' } },
      { color: { contains: search, mode: 'insensitive' } },
      { leadSource: { contains: search, mode: 'insensitive' } },
      { pipelineStage: { contains: search, mode: 'insensitive' } },
      { preferredPaymentBank: { contains: search, mode: 'insensitive' } },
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
      {
        customer: {
          city: { contains: search, mode: 'insensitive' },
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
          owner: {
            select: {
              id: true,
              name: true,
            },
          } as any,
          followUps: {
            where: { status: 'PENDING' },
            orderBy: { followUpDate: 'asc' },
            take: 1,
          },
        } as any,
      } as any),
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
          owner: {
            select: {
              id: true,
              name: true,
            },
          } as any,
          followUps: {
            where: { status: 'PENDING' },
            orderBy: { followUpDate: 'asc' },
            take: 1,
          },
        } as any,
      } as any),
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
        owner: {
          select: {
            id: true,
            name: true,
          },
        } as any,
        followUps: {
          where: { isActive: true },
          select: { id: true, storeId: true, followUpDate: true, status: true },
          orderBy: { followUpDate: 'desc' },
        },
      } as any,
    } as any);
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
        owner: {
          select: {
            id: true,
            name: true,
          },
        } as any,
        followUps: {
          where: { isActive: true },
          select: { id: true, storeId: true, followUpDate: true, status: true },
          orderBy: { followUpDate: 'desc' },
        },
      } as any,
    } as any);
  }

  return leads;
}
