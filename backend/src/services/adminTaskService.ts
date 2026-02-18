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
export async function getAdminTasks(storeId: number, status?: TaskStatus) {
  return prisma.task.findMany({
    where: {
      storeId,
      status: status ? status : { not: 'RESOLVED' }, // Default show pending/in-progress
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

/**
 * Update task status (Resolve/Reject)
 */
export async function updateAdminTaskStatus(
  taskId: number,
  status: TaskStatus,
  adminComment?: string
) {
  return prisma.task.update({
    where: { id: taskId },
    data: {
      status,
      adminComment,
      resolvedAt: status === 'RESOLVED' || status === 'REJECTED' ? new Date() : null,
    },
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
            isActive: true
        }
    });

    if (tasks.length === 0) return;

    // Mark all as resolved
    await prisma.task.updateMany({
        where: {
            relatedEntity,
            relatedId,
            status: { in: ['PENDING', 'IN_PROGRESS'] }
        },
        data: {
            status: 'RESOLVED',
            adminComment: comment,
            resolvedAt: new Date()
        }
    });
}
