/**
 * Customer Filter Service
 * Advanced filtering for CRM campaign targeting
 */

import { Prisma } from '@prisma/client';

import { prisma } from '../../configs/database';

export interface CustomerFilter {
  // Location filters
  cities?: string[];
  states?: string[];
  pinCodes?: string[];
  districts?: string[];

  // Customer attributes
  audienceType?: 'ALL' | 'EXISTING_CUSTOMERS' | 'NEW_LEADS';
  customerRoles?: ('CUSTOMER' | 'DEALER')[];
  preferredPaymentMethods?: (
    | 'CREDIT_CARD'
    | 'DEBIT_CARD'
    | 'UPI'
    | 'CASH'
    | 'NET_BANKING'
    | 'EMI'
    | 'OTHER'
  )[];
  preferredPaymentBanks?: string[];
  tags?: string[];
  hasEmail?: boolean;

  // Purchase behavior
  hasPurchased?: boolean;
  purchasedAfter?: Date;
  purchasedBefore?: Date;
  minTotalSpent?: number;
  maxTotalSpent?: number;
  purchasedBrands?: string[];
  purchasedCategories?: (
    | 'NEW_PHONE'
    | 'OLD_PHONE'
    | 'AIRBUDS'
    | 'CHARGER'
    | 'CASE'
    | 'SCREEN_PROTECTOR'
    | 'HEADPHONES'
    | 'SPEAKER'
    | 'POWER_BANK'
    | 'CABLE'
    | 'OTHER_INVENTORY'
  )[];
  minPurchaseCount?: number;
  maxPurchaseCount?: number;

  // Engagement
  lastInteractionAfter?: Date;
  lastInteractionBefore?: Date;
  hasLead?: boolean;
  leadStatuses?: string[];
  leadBrands?: string[];
  leadModels?: string[];
  leadColors?: string[];
  minLeadBudget?: number;
  maxLeadBudget?: number;
  hasFollowUp?: boolean;

  // Campaign history
  excludeCampaignIds?: number[];
  receivedCampaignIds?: number[];

  // Store association
  storeIds?: number[];

  // Limits and pagination
  limit?: number;
  offset?: number;
}

export interface FilteredCustomer {
  id: number;
  name: string;
  phoneNumber: string;
  email: string | null;
  city: string | null;
  state: string | null;
  role: string;
  preferredPaymentMethod?:
    | 'CREDIT_CARD'
    | 'DEBIT_CARD'
    | 'UPI'
    | 'CASH'
    | 'NET_BANKING'
    | 'EMI'
    | 'OTHER'
    | null;
  tags: string[];
  lastInteraction: Date | null;
  totalPurchases?: number;
  totalSpent?: number;
}

export interface FilterResult {
  customers: FilteredCustomer[];
  totalCount: number;
  filter: CustomerFilter;
}

/**
 * Build Prisma where clause from filter
 */
function buildWhereClause(filter: CustomerFilter): Prisma.CustomerWhereInput {
  const where: Prisma.CustomerWhereInput = {
    isActive: true,
  };

  // Location filters
  if (filter.cities && filter.cities.length > 0) {
    where.city = { in: filter.cities, mode: 'insensitive' };
  }

  if (filter.states && filter.states.length > 0) {
    where.state = { in: filter.states, mode: 'insensitive' };
  }

  if (filter.pinCodes && filter.pinCodes.length > 0) {
    where.pinCode = { in: filter.pinCodes };
  }

  if (filter.districts && filter.districts.length > 0) {
    where.district = { in: filter.districts, mode: 'insensitive' };
  }

  // Customer attributes
  if (filter.audienceType === 'EXISTING_CUSTOMERS') {
    where.sales = { some: { isActive: true } };
  }
  if (filter.audienceType === 'NEW_LEADS') {
    const existingAnd = Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : [];
    where.AND = [
      ...existingAnd,
      { leads: { some: { isActive: true } } },
      { sales: { none: { isActive: true } } },
    ];
  }

  if (filter.customerRoles && filter.customerRoles.length > 0) {
    where.role = { in: filter.customerRoles };
  }
  if (filter.preferredPaymentMethods && filter.preferredPaymentMethods.length > 0) {
    where.preferredPaymentMethod = { in: filter.preferredPaymentMethods };
  }
  if (filter.preferredPaymentBanks && filter.preferredPaymentBanks.length > 0) {
    where.preferredPaymentBank = { in: filter.preferredPaymentBanks, mode: 'insensitive' };
  }
  if (filter.storeIds && filter.storeIds.length > 0) {
    const existingAnd = Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : [];
    const storeScopedWhere: Prisma.CustomerWhereInput = {
      OR: [
        { sales: { some: { isActive: true, storeId: { in: filter.storeIds } } } },
        { followUps: { some: { isActive: true, storeId: { in: filter.storeIds } } } },
      ],
    };
    where.AND = [
      ...existingAnd,
      storeScopedWhere,
    ];
  }

  if (filter.tags && filter.tags.length > 0) {
    where.tags = { hasSome: filter.tags };
  }

  if (filter.hasEmail !== undefined) {
    where.email = filter.hasEmail ? { not: null } : null;
  }

  // Campaign exclusion
  if (filter.excludeCampaignIds && filter.excludeCampaignIds.length > 0) {
    where.campaignRecipients = {
      none: {
        campaignId: { in: filter.excludeCampaignIds },
      },
    };
  }

  // Must have received specific campaigns
  if (filter.receivedCampaignIds && filter.receivedCampaignIds.length > 0) {
    where.campaignRecipients = {
      some: {
        campaignId: { in: filter.receivedCampaignIds },
        status: 'SENT',
      },
    };
  }

  // Last interaction filters
  if (filter.lastInteractionAfter || filter.lastInteractionBefore) {
    where.lastInteraction = {};
    if (filter.lastInteractionAfter) {
      where.lastInteraction.gte = filter.lastInteractionAfter;
    }
    if (filter.lastInteractionBefore) {
      where.lastInteraction.lte = filter.lastInteractionBefore;
    }
  }

  const hasLeadScopedFilters =
    (filter.leadStatuses && filter.leadStatuses.length > 0) ||
    (filter.leadBrands && filter.leadBrands.length > 0) ||
    (filter.leadModels && filter.leadModels.length > 0) ||
    (filter.leadColors && filter.leadColors.length > 0) ||
    filter.minLeadBudget !== undefined ||
    filter.maxLeadBudget !== undefined;

  if (filter.hasLead === false && !hasLeadScopedFilters) {
    where.leads = { none: { isActive: true } };
  } else if (filter.hasLead === true || hasLeadScopedFilters) {
    const leadWhere: Prisma.LeadWhereInput = {
      isActive: true,
    };

    if (filter.leadStatuses && filter.leadStatuses.length > 0) {
      leadWhere.OR = [
        { status: { in: filter.leadStatuses } },
        { pipelineStage: { in: filter.leadStatuses } },
      ];
    }
    if (filter.leadBrands && filter.leadBrands.length > 0) {
      leadWhere.brand = { in: filter.leadBrands, mode: 'insensitive' };
    }
    if (filter.leadModels && filter.leadModels.length > 0) {
      leadWhere.model = { in: filter.leadModels, mode: 'insensitive' };
    }
    if (filter.leadColors && filter.leadColors.length > 0) {
      leadWhere.color = { in: filter.leadColors, mode: 'insensitive' };
    }
    if (filter.minLeadBudget !== undefined || filter.maxLeadBudget !== undefined) {
      const budgetClauses: Prisma.LeadWhereInput[] = [];
      if (filter.minLeadBudget !== undefined) {
        budgetClauses.push({
          OR: [
            { budgetMin: { gte: filter.minLeadBudget } },
            { budgetMax: { gte: filter.minLeadBudget } },
          ],
        });
      }
      if (filter.maxLeadBudget !== undefined) {
        budgetClauses.push({
          OR: [
            { budgetMin: { lte: filter.maxLeadBudget } },
            { budgetMax: { lte: filter.maxLeadBudget } },
          ],
        });
      }
      if (budgetClauses.length > 0) {
        const existingAnd = leadWhere.AND
          ? Array.isArray(leadWhere.AND)
            ? leadWhere.AND
            : [leadWhere.AND]
          : [];
        leadWhere.AND = [...existingAnd, ...budgetClauses];
      }
    }

    where.leads = { some: leadWhere };
  }

  // Has follow-ups
  if (filter.hasFollowUp !== undefined) {
    if (filter.hasFollowUp) {
      where.followUps = { some: { isActive: true } };
    } else {
      where.followUps = { none: {} };
    }
  }

  return where;
}

/**
 * Filter customers with advanced criteria
 */
export async function filterCustomers(filter: CustomerFilter): Promise<FilterResult> {
  const where = buildWhereClause(filter);
  const limit = filter.limit ?? 1000;
  const offset = filter.offset ?? 0;

  // For purchase-based filters, we need to use aggregation
  const needsPurchaseAggregation =
    filter.hasPurchased !== undefined ||
    filter.purchasedAfter ||
    filter.purchasedBefore ||
    filter.minTotalSpent !== undefined ||
    filter.maxTotalSpent !== undefined ||
    filter.purchasedBrands?.length ||
    filter.purchasedCategories?.length ||
    filter.minPurchaseCount !== undefined ||
    filter.maxPurchaseCount !== undefined;

  if (needsPurchaseAggregation) {
    return filterWithPurchaseAggregation(filter, where, limit, offset);
  }

  // Simple filter without aggregation
  const [customers, totalCount] = await Promise.all([
    prisma.customer.findMany({
      where,
      take: limit,
      skip: offset,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        phoneNumber: true,
        email: true,
        city: true,
        state: true,
        role: true,
        preferredPaymentMethod: true,
        tags: true,
        lastInteraction: true,
      },
    }),
    prisma.customer.count({ where }),
  ]);

  return {
    customers: customers.map((c) => ({
      ...c,
      role: c.role as string,
    })),
    totalCount,
    filter,
  };
}

/**
 * Filter with purchase aggregation
 */
async function filterWithPurchaseAggregation(
  filter: CustomerFilter,
  baseWhere: Prisma.CustomerWhereInput,
  limit: number,
  offset: number
): Promise<FilterResult> {
  // Build sales filter conditions
  const salesWhere: Prisma.SaleWhereInput = {
    isActive: true,
  };

  if (filter.purchasedAfter) {
    salesWhere.createdAt = { ...(salesWhere.createdAt as object), gte: filter.purchasedAfter };
  }
  if (filter.purchasedBefore) {
    salesWhere.createdAt = { ...(salesWhere.createdAt as object), lte: filter.purchasedBefore };
  }
  if (filter.purchasedCategories && filter.purchasedCategories.length > 0) {
    salesWhere.inventoryType = { in: filter.purchasedCategories };
  }
  if (filter.storeIds && filter.storeIds.length > 0) {
    salesWhere.storeId = { in: filter.storeIds };
  }

  // Get customers with their sales aggregation
  const customersWithSales = await prisma.customer.findMany({
    where: {
      ...baseWhere,
      ...(filter.hasPurchased === true ? { sales: { some: salesWhere } } : {}),
      ...(filter.hasPurchased === false ? { sales: { none: {} } } : {}),
    },
    include: {
      sales: {
        where: salesWhere,
        select: {
          id: true,
          totalPrice: true,
          inventoryType: true,
          createdAt: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  // Apply aggregation filters
  let filtered = customersWithSales;

  // Filter by total spent
  if (filter.minTotalSpent !== undefined || filter.maxTotalSpent !== undefined) {
    filtered = filtered.filter((c) => {
      const totalSpent = c.sales.reduce((sum, s) => sum + s.totalPrice, 0);
      if (filter.minTotalSpent !== undefined && totalSpent < filter.minTotalSpent) return false;
      if (filter.maxTotalSpent !== undefined && totalSpent > filter.maxTotalSpent) return false;
      return true;
    });
  }

  // Filter by purchase count
  if (filter.minPurchaseCount !== undefined || filter.maxPurchaseCount !== undefined) {
    filtered = filtered.filter((c) => {
      const count = c.sales.length;
      if (filter.minPurchaseCount !== undefined && count < filter.minPurchaseCount) return false;
      if (filter.maxPurchaseCount !== undefined && count > filter.maxPurchaseCount) return false;
      return true;
    });
  }

  // Filter by brand (requires joining with inventory)
  if (filter.purchasedBrands && filter.purchasedBrands.length > 0) {
    // This would require additional logic to check inventory brands
    // For now, we'll skip this filter in the aggregation
    console.warn('purchasedBrands filter not fully implemented in aggregation');
  }

  const totalCount = filtered.length;
  const paginated = filtered.slice(offset, offset + limit);

  return {
    customers: paginated.map((c) => ({
      id: c.id,
      name: c.name,
      phoneNumber: c.phoneNumber,
      email: c.email,
      city: c.city,
      state: c.state,
      role: c.role as string,
      preferredPaymentMethod: c.preferredPaymentMethod,
      tags: c.tags,
      lastInteraction: c.lastInteraction,
      totalPurchases: c.sales.length,
      totalSpent: c.sales.reduce((sum, s) => sum + s.totalPrice, 0),
    })),
    totalCount,
    filter,
  };
}

/**
 * Preview count for a filter (without fetching all customers)
 */
export async function previewFilterCount(filter: CustomerFilter): Promise<{
  count: number;
  filter: CustomerFilter;
}> {
  const where = buildWhereClause(filter);

  // For simple filters, just count
  const needsPurchaseAggregation =
    filter.hasPurchased !== undefined ||
    filter.purchasedAfter ||
    filter.purchasedBefore ||
    filter.minTotalSpent !== undefined ||
    filter.maxTotalSpent !== undefined ||
    filter.minPurchaseCount !== undefined ||
    filter.maxPurchaseCount !== undefined;

  if (!needsPurchaseAggregation) {
    const count = await prisma.customer.count({ where });
    return { count, filter };
  }

  // For purchase filters, we need to do the full aggregation
  const result = await filterCustomers({ ...filter, limit: 100000, offset: 0 });
  return { count: result.totalCount, filter };
}

/**
 * Get distinct values for filter options
 */
export async function getFilterOptions(): Promise<{
  cities: string[];
  states: string[];
  districts: string[];
  tags: string[];
  leadStatuses: string[];
  preferredPaymentMethods: string[];
}> {
  const [
    citiesResult,
    statesResult,
    districtsResult,
    tagsResult,
    leadStatusesResult,
    preferredPaymentMethodsResult,
  ] = await Promise.all([
    prisma.customer.findMany({
      where: { city: { not: null }, isActive: true },
      select: { city: true },
      distinct: ['city'],
      take: 100,
    }),
    prisma.customer.findMany({
      where: { state: { not: null }, isActive: true },
      select: { state: true },
      distinct: ['state'],
      take: 50,
    }),
    prisma.customer.findMany({
      where: { district: { not: null }, isActive: true },
      select: { district: true },
      distinct: ['district'],
      take: 100,
    }),
    prisma.customer.findMany({
      where: { isActive: true, tags: { isEmpty: false } },
      select: { tags: true },
      take: 100,
    }),
    prisma.lead.findMany({
      select: { status: true },
      distinct: ['status'],
    }),
    prisma.customer.findMany({
      where: { preferredPaymentMethod: { not: null }, isActive: true },
      select: { preferredPaymentMethod: true },
      distinct: ['preferredPaymentMethod'],
    }),
  ]);

  // Flatten and dedupe tags
  const allTags = new Set<string>();
  for (const row of tagsResult) {
    for (const tag of row.tags) {
      allTags.add(tag);
    }
  }

  return {
    cities: citiesResult
      .map((c) => c.city!)
      .filter(Boolean)
      .sort(),
    states: statesResult
      .map((s) => s.state!)
      .filter(Boolean)
      .sort(),
    districts: districtsResult
      .map((d) => d.district!)
      .filter(Boolean)
      .sort(),
    tags: Array.from(allTags).sort(),
    leadStatuses: leadStatusesResult.map((l) => l.status).sort(),
    preferredPaymentMethods: preferredPaymentMethodsResult
      .map((c) => c.preferredPaymentMethod!)
      .filter(Boolean)
      .sort(),
  };
}

/**
 * Add filtered customers to a campaign
 */
export async function addFilteredCustomersToCampaign(
  campaignId: number,
  filter: CustomerFilter,
  storeId?: number
): Promise<{ added: number; skipped: number }> {
  const result = await filterCustomers({ ...filter, limit: 10000 });

  let added = 0;
  let skipped = 0;

  for (const customer of result.customers) {
    try {
      await prisma.campaignRecipient.create({
        data: {
          campaignId,
          customerId: customer.id,
          storeId,
          status: 'PENDING',
          deliveryStatus: 'PENDING',
        },
      });
      added++;
    } catch (error) {
      // Likely duplicate - campaign+customer unique constraint
      skipped++;
    }
  }

  // Store filter criteria on campaign
  await prisma.campaign.update({
    where: { id: campaignId },
    data: {
      filterCriteria: filter as Prisma.InputJsonValue,
    },
  });

  return { added, skipped };
}
