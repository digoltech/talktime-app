/**
 * Admin Task Controller
 */

import { TaskStatus } from '@prisma/client';
import { Request, Response } from 'express';

import {
  getAdminTasks,
  updateAdminTaskStatus,
} from '../services/adminTaskService';
import {
  successResponse,
  errorResponse,
  badRequestResponse,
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

    const { status } = req.query;
    
    // Validate status if provided
    let statusFilter: TaskStatus | undefined = undefined;
    if (status && Object.values(TaskStatus).includes(status as TaskStatus)) {
        statusFilter = status as TaskStatus;
    }

    const tasks = await getAdminTasks(storeId, statusFilter);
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

    if (!status || !Object.values(TaskStatus).includes(status)) {
      badRequestResponse(res, 'Invalid or missing status');
      return;
    }

    const updatedTask = await updateAdminTaskStatus(taskId, status, adminComment);
    successResponse(res, updatedTask, 'Task updated successfully');
  } catch (error) {
    errorResponse(res, 'Failed to update task', 500, 'INTERNAL_ERROR', error as Error);
  }
};
