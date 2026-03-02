import { Prisma, TaskPriority } from '@prisma/client';

import { prisma } from '../configs/database';

interface AuditLogData {
  action: string;
  entity: string;
  entityId?: number | null;
  userId?: number | null;
  storeId?: number | null;
  priority?: TaskPriority;
  details?: Record<string, unknown>;
  ipAddress?: string;
}

interface AuditLogFilter {
  storeId?: number;
  userId?: number;
  action?: string;
  entity?: string;
  priority?: TaskPriority;
  startDate?: Date;
  endDate?: Date;
  page?: number;
  limit?: number;
}

export const logActivity = async (data: AuditLogData): Promise<void> => {
  try {
    const details = (data.details || {}) as Prisma.InputJsonValue;
    await prisma.auditLog.create({
      data: {
        action: data.action,
        entity: data.entity,
        entityId: data.entityId,
        userId: data.userId,
        storeId: data.storeId,
        priority: data.priority || TaskPriority.MEDIUM,
        details,
        ipAddress: data.ipAddress,
      },
    });
  } catch (error) {
    console.error('Failed to create audit log:', error);
    // We don't throw here to avoid failing main business logic if logging fails
  }
};

export const getAuditLogs = async (filters: AuditLogFilter) => {
  const { storeId, userId, action, entity, priority, startDate, endDate, page = 1, limit = 20 } = filters;
  const skip = (page - 1) * limit;

  const where: any = {};

  if (storeId) where.storeId = storeId;
  if (userId) where.userId = userId;
  if (action) where.action = { contains: action, mode: 'insensitive' };
  if (entity) where.entity = entity;
  if (priority) where.priority = priority;

  if (startDate || endDate) {
    where.createdAt = {};
    if (startDate) where.createdAt.gte = startDate;
    if (endDate) where.createdAt.lte = endDate;
  }

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, name: true, role: true } },
        store: { select: { id: true, name: true } },
      },
    }),
    prisma.auditLog.count({ where }),
  ]);

  return {
    logs,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
};
