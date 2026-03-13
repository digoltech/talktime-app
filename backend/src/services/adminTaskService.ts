/**
 * Admin Task Service
 * Handles creation and management of tasks for store admins
 */

import { TaskStatus, TaskPriority } from '@prisma/client';

import { prisma } from '../configs/database';

export interface CreateAdminTaskInput {
  title: string;
  description?: string;
  priority?: TaskPriority;
  storeId: number;
  createdById: number;
  relatedEntity?: string; // e.g., 'DISCOUNT_REQUEST', 'INVENTORY', 'OLD_PHONE'
  relatedId?: number;
  assignedToId?: number; // Optional: Assign to specific admin
}

/**
 * Create a new task for Admin
 */
export async function createAdminTask(input: CreateAdminTaskInput) {
  const {
    title,
    description,
    priority = 'MEDIUM',
    storeId,
    createdById,
    relatedEntity,
    relatedId,
    assignedToId,
  } = input;

  return prisma.task.create({
    data: {
      title,
      description,
      priority,
      status: 'PENDING',
      storeId,
      createdById,
      assignedToId, // Can be null, meaning "Any Admin"
      relatedEntity,
      relatedId,
      isActive: true,
    },
  });
}

/**
 * Get tasks for a store (Admin View)
 */
export async function getAdminTasks(storeId: number, status?: TaskStatus, includeResolved = false) {
  return prisma.task.findMany({
    where: {
      storeId,
      status: status ? status : includeResolved ? undefined : { not: 'RESOLVED' },
      isActive: true,
    },
    include: {
      createdBy: {
        select: { id: true, name: true, role: true },
      },
      assignedTo: {
        select: { id: true, name: true },
      },
    },
    orderBy: [
      { priority: 'desc' }, // High priority first
      { createdAt: 'desc' }, // Newest first
    ],
  });
}

export async function getAdminTaskBoard(storeId: number, assigneeId?: number) {
  const where = {
    isActive: true,
    storeId,
    ...(assigneeId ? { assignedToId: assigneeId } : {}),
  };

  const [tasks, total, pending, inProgress, resolved, rejected, overdue, dueToday] = await Promise.all([
    prisma.task.findMany({
      where,
      include: {
        createdBy: {
          select: { id: true, name: true, role: true },
        },
        assignedTo: {
          select: { id: true, name: true, role: true },
        },
      },
      orderBy: [{ priority: 'desc' }, { dueDate: 'asc' }, { createdAt: 'desc' }],
    }),
    prisma.task.count({ where }),
    prisma.task.count({ where: { ...where, status: 'PENDING' } }),
    prisma.task.count({ where: { ...where, status: 'IN_PROGRESS' } }),
    prisma.task.count({ where: { ...where, status: 'RESOLVED' } }),
    prisma.task.count({ where: { ...where, status: 'REJECTED' } }),
    prisma.task.count({
      where: {
        ...where,
        dueDate: { lt: new Date() },
        status: { in: ['PENDING', 'IN_PROGRESS'] },
      },
    }),
    prisma.task.count({
      where: {
        ...where,
        dueDate: {
          gte: new Date(new Date().setHours(0, 0, 0, 0)),
          lte: new Date(new Date().setHours(23, 59, 59, 999)),
        },
        status: { in: ['PENDING', 'IN_PROGRESS'] },
      },
    }),
  ]);

  return {
    lanes: {
      blocked: tasks.filter(task => task.status === 'REJECTED'),
      dueToday: tasks.filter(task => task.status === 'PENDING' && task.dueDate && new Date(task.dueDate) <= new Date(new Date().setHours(23, 59, 59, 999))),
      inProgress: tasks.filter(task => task.status === 'IN_PROGRESS'),
      overdue: tasks.filter(task => task.dueDate && new Date(task.dueDate) < new Date() && ['PENDING', 'IN_PROGRESS'].includes(task.status)),
      pending: tasks.filter(task => task.status === 'PENDING'),
      resolved: tasks.filter(task => task.status === 'RESOLVED'),
    },
    metrics: {
      averageResolutionHours: 0,
      dueToday,
      overdue,
      resolved,
      total,
      rejected,
      inProgress,
      pending,
      slaBreached: overdue,
    },
  };
}

export async function bulkUpdateAdminTaskStatus({
  ids,
  status,
  adminComment,
  storeId,
}: {
  ids: number[];
  status: TaskStatus;
  adminComment?: string;
  storeId: number;
}) {
  return prisma.task.updateMany({
    where: {
      id: { in: ids },
      storeId,
      isActive: true,
    },
    data: {
      status,
      adminComment,
      resolvedAt: status === 'RESOLVED' || status === 'REJECTED' ? new Date() : null,
    },
  });
}

/**
 * Update task status (Resolve/Reject)
 */
export async function updateAdminTaskStatus(
  taskId: number,
  status: TaskStatus,
  adminComment?: string,
  storeId?: number
) {
  if (storeId) {
    const task = await prisma.task.findFirst({
      where: { id: taskId, isActive: true, storeId },
      select: { id: true },
    });
    if (!task) {
      throw new Error('Task not found for this store');
    }
  }

  return prisma.task.update({
    where: { id: taskId },
    data: {
      status,
      adminComment,
      resolvedAt: status === 'RESOLVED' || status === 'REJECTED' ? new Date() : null,
    },
  });
}

export async function deleteAdminTask(taskId: number, storeId: number) {
  const task = await prisma.task.findFirst({
    where: { id: taskId, isActive: true, storeId },
    select: { id: true },
  });

  if (!task) {
    throw new Error('Task not found for this store');
  }

  return prisma.task.update({
    where: { id: taskId },
    data: { isActive: false },
  });
}

/**
 * Auto-resolve related task
 * Use this when the underlying entity (e.g., DiscountRequest) is handled separately
 */
export async function resolveTaskByRelatedEntity(
  relatedEntity: string,
  relatedId: number,
  comment = 'Auto-resolved via Action'
) {
  // Find pending tasks for this entity
  const tasks = await prisma.task.findMany({
    where: {
      relatedEntity,
      relatedId,
      status: { in: ['PENDING', 'IN_PROGRESS'] },
      isActive: true,
    },
  });

  if (tasks.length === 0) return;

  // Mark all as resolved
  await prisma.task.updateMany({
    where: {
      relatedEntity,
      relatedId,
      status: { in: ['PENDING', 'IN_PROGRESS'] },
    },
    data: {
      status: 'RESOLVED',
      adminComment: comment,
      resolvedAt: new Date(),
    },
  });
}
