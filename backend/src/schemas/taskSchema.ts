// schemas/taskSchema.ts

import { z } from 'zod';

import { TaskPriority, TaskStatus } from '../utils/constants';

export const addTaskBodySchema = z.object({
  title: z.string().min(1, 'Title is required').max(100, 'Title is too long'),
  description: z.string().max(500, 'Description is too long').optional(),
  priority: z
    .enum(Object.values(TaskPriority) as [string, ...string[]], {
      errorMap: () => ({ message: 'Invalid priority' }),
    })
    .optional(),
  status: z
    .enum(Object.values(TaskStatus) as [string, ...string[]], {
      errorMap: () => ({ message: 'Invalid status' }),
    })
    .optional(),
  assignedToId: z.number().int().positive('Valid assignee ID is required').optional(),
  storeId: z.number().int().positive('Valid store ID is required').optional(),
  relatedEntity: z.string().max(50, 'Related entity is too long').optional(),
  relatedId: z.number().int().positive('Valid related ID is required').optional(),
  dueDate: z.string().datetime({ message: 'Invalid due date format' }).optional(),
});

export const updateTaskBodySchema = z.object({
  title: z.string().min(1, 'Title is required').max(100, 'Title is too long').optional(),
  description: z.string().max(500, 'Description is too long').optional(),
  priority: z
    .enum(Object.values(TaskPriority) as [string, ...string[]], {
      errorMap: () => ({ message: 'Invalid priority' }),
    })
    .optional(),
  status: z
    .enum(Object.values(TaskStatus) as [string, ...string[]], {
      errorMap: () => ({ message: 'Invalid status' }),
    })
    .optional(),
  assignedToId: z.number().int().positive('Valid assignee ID is required').nullable().optional(),
  storeId: z.number().int().positive('Valid store ID is required').nullable().optional(),
  relatedEntity: z.string().max(50, 'Related entity is too long').nullable().optional(),
  relatedId: z.number().int().positive('Valid related ID is required').nullable().optional(),
  dueDate: z.string().datetime({ message: 'Invalid due date format' }).nullable().optional(),
});

export const resolveTaskBodySchema = z.object({
  status: z.enum([TaskStatus.RESOLVED, TaskStatus.REJECTED], {
    errorMap: () => ({ message: 'Invalid resolution status' }),
  }),
  adminComment: z.string().max(500, 'Admin comment is too long').optional(),
});

export const updateTaskParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'ID must be a valid integer'),
});

export const resolveTaskParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'ID must be a valid integer'),
});

export const deleteTaskParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'ID must be a valid integer'),
});

export const getAllTasksQuerySchema = z.object({
  page: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 1))
    .refine((val) => val >= 1, { message: 'Page must be at least 1' }),
  limit: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 15))
    .refine((val) => val >= 1 && val <= 100, { message: 'Limit must be between 1 and 100' }),
  search: z.string().max(100, 'Search term is too long').optional(),
  priority: z.string().optional(),
  status: z.string().optional(),
  storeId: z.string().regex(/^\d+$/, 'Store ID must be a valid integer').optional(),
  createdById: z.string().regex(/^\d+$/, 'Created by ID must be a valid integer').optional(),
  assignedToId: z.string().regex(/^\d+$/, 'Assigned to ID must be a valid integer').optional(),
  isActive: z.enum(['true', 'false']).optional(),
});

export const getTaskByIdParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'ID must be a valid integer'),
});
