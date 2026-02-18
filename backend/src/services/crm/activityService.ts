import { prisma } from '../../configs/database';

interface CreateActivityInput {
  customerId: number;
  activityType: string;
  entity?: string;
  entityId?: number;
  description?: string;
}

export async function createActivityService(data: CreateActivityInput) {
  return prisma.customerActivity.create({
    data: {
      customerId: data.customerId,
      activityType: data.activityType,
      entity: data.entity,
      entityId: data.entityId,
      description: data.description,
    },
  });
}

interface GetActivitiesQuery {
  customerId: number;
  page: number;
  limit: number;
  activityType?: string;
}

export async function getCustomerActivitiesService(query: GetActivitiesQuery) {
  const { customerId, page, limit, activityType } = query;
  const skip = (page - 1) * limit;

  const where = {
    customerId,
    ...(activityType && { activityType }),
  };

  const [activities, total] = await Promise.all([
    prisma.customerActivity.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.customerActivity.count({ where }),
  ]);

  return {
    activities,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

interface RecentActivitiesQuery {
  page: number;
  limit: number;
  activityType?: string;
  storeId?: number;
}

export async function getRecentActivitiesService(query: RecentActivitiesQuery) {
  const { page, limit, activityType, storeId } = query;
  const skip = (page - 1) * limit;

  // If storeId is provided, filter by customers who have sales in that store
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = activityType ? { activityType } : {};

  if (storeId) {
    where.customer = {
      sales: {
        some: { storeId },
      },
    };
  }

  const [activities, total] = await Promise.all([
    prisma.customerActivity.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        customer: {
          select: { id: true, name: true, phoneNumber: true },
        },
      },
    }),
    prisma.customerActivity.count({ where }),
  ]);

  return {
    activities,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function getActivityTypesService() {
  const types = await prisma.customerActivity.groupBy({
    by: ['activityType'],
    _count: { activityType: true },
    orderBy: { _count: { activityType: 'desc' } },
  });

  return types.map((t) => ({
    type: t.activityType,
    count: t._count.activityType,
  }));
}
