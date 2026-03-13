/**
 * Admin Task Controller
 */

import { TaskStatus } from '@prisma/client';
import { Request, Response } from 'express';

import {
  bulkUpdateAdminTaskStatus,
  deleteAdminTask,
  getAdminTaskBoard,
  getAdminTasks,
  updateAdminTaskStatus,
} from '../services/adminTaskService';
import {
  successResponse,
  errorResponse,
  badRequestResponse,
  notFoundResponse,
  unauthorizedResponse,
} from '../utils/apiResponse';

/**
 * Get tasks for the current user's store
 */
export const getMyStoreTasks = async (req: Request, res: Response): Promise<void> => {
  try {
    const storeId = req.user?.storeId;
    if (!storeId) {
      unauthorizedResponse(res, 'User is not associated with a store');
      return;
    }

    const { includeResolved, status } = req.query;

    // Validate status if provided
    let statusFilter: TaskStatus | undefined = undefined;
    if (status && Object.values(TaskStatus).includes(status as TaskStatus)) {
      statusFilter = status as TaskStatus;
    }

    const includeResolvedTasks =
      includeResolved === 'true' || includeResolved === '1' || includeResolved === true;

    const tasks = await getAdminTasks(storeId, statusFilter, includeResolvedTasks);
    successResponse(res, tasks, 'Tasks retrieved successfully');
  } catch (error) {
    errorResponse(res, 'Failed to fetch tasks', 500, 'INTERNAL_ERROR', error as Error);
  }
};

/**
 * Update task status
 */
export const updateTask = async (req: Request, res: Response): Promise<void> => {
  try {
    const taskId = Number(req.params.id);
    const { status, adminComment } = req.body;
    const storeId = req.user?.storeId;

    if (!status || !Object.values(TaskStatus).includes(status)) {
      badRequestResponse(res, 'Invalid or missing status');
      return;
    }

    if (!storeId) {
      unauthorizedResponse(res, 'User is not associated with a store');
      return;
    }

    const updatedTask = await updateAdminTaskStatus(taskId, status, adminComment, storeId);
    successResponse(res, updatedTask, 'Task updated successfully');
  } catch (error) {
    if ((error as Error)?.message === 'Task not found for this store') {
      notFoundResponse(res, 'Task not found');
      return;
    }
    errorResponse(res, 'Failed to update task', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const getTaskBoard = async (req: Request, res: Response): Promise<void> => {
  try {
    const storeId = req.user?.storeId;
    if (!storeId) {
      unauthorizedResponse(res, 'User is not associated with a store');
      return;
    }

    const assigneeId = req.query.assigneeId ? Number(req.query.assigneeId) : undefined;
    const board = await getAdminTaskBoard(storeId, assigneeId);
    successResponse(res, board, 'Task board retrieved successfully');
  } catch (error) {
    errorResponse(res, 'Failed to fetch task board', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const bulkUpdateTasks = async (req: Request, res: Response): Promise<void> => {
  try {
    const storeId = req.user?.storeId;
    if (!storeId) {
      unauthorizedResponse(res, 'User is not associated with a store');
      return;
    }

    const ids = Array.isArray(req.body.ids) ? req.body.ids.map(Number).filter(Boolean) : [];
    const { adminComment, status } = req.body;
    if (!ids.length || !status || !Object.values(TaskStatus).includes(status)) {
      badRequestResponse(res, 'ids and valid status are required');
      return;
    }

    const result = await bulkUpdateAdminTaskStatus({ ids, status, adminComment, storeId });
    successResponse(res, result, 'Tasks updated successfully');
  } catch (error) {
    errorResponse(res, 'Failed to bulk update tasks', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const deleteTask = async (req: Request, res: Response): Promise<void> => {
  try {
    const taskId = Number(req.params.id);
    const storeId = req.user?.storeId;

    if (!storeId) {
      unauthorizedResponse(res, 'User is not associated with a store');
      return;
    }

    await deleteAdminTask(taskId, storeId);
    successResponse(res, null, 'Task deleted successfully');
  } catch (error) {
    if ((error as Error)?.message === 'Task not found for this store') {
      notFoundResponse(res, 'Task not found');
      return;
    }
    errorResponse(res, 'Failed to delete task', 500, 'INTERNAL_ERROR', error as Error);
  }
};
