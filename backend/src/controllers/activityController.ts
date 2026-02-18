import type { Request, Response } from 'express';

import {
  createActivityService,
  getCustomerActivitiesService,
  getRecentActivitiesService,
  getActivityTypesService,
} from '../services/crm/activityService';
import {
  successResponse,
  createdResponse,
  badRequestResponse,
  errorResponse,
} from '../utils/apiResponse';

export const createActivity = async (req: Request, res: Response): Promise<void> => {
  try {
    const { customerId, activityType, entity, entityId, description } = req.body;

    if (!customerId || !activityType) {
      badRequestResponse(res, 'customerId and activityType are required');
      return;
    }

    const activity = await createActivityService({
      customerId,
      activityType,
      entity,
      entityId,
      description,
    });

    createdResponse(res, activity, 'Activity created successfully');
  } catch (error) {
    errorResponse(res, 'Failed to log activity', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const getCustomerActivities = async (req: Request, res: Response): Promise<void> => {
  try {
    const customerId = Number(req.params.customerId);
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const activityType = req.query.activityType as string | undefined;

    if (!customerId || isNaN(customerId)) {
      badRequestResponse(res, 'Valid customerId is required');
      return;
    }

    const result = await getCustomerActivitiesService({
      customerId,
      page,
      limit,
      activityType,
    });

    successResponse(res, result, 'Activities retrieved successfully');
  } catch(error){
    errorResponse(res, 'Failed to fetch activities', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};

export const getRecentActivities = async (req: Request, res: Response): Promise<void> => {
  try {
    const storeId = req.user?.storeId;
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const activityType = req.query.activityType as string | undefined;

    const result = await getRecentActivitiesService({
      page,
      limit,
      activityType,
      storeId: storeId ?? undefined,
    });

    successResponse(res, result, 'Recent activities retrieved successfully');
  } catch(error){
    errorResponse(res, 'Failed to fetch recent activities', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};

export const getActivityTypes = async (_req: Request, res: Response): Promise<void> => {
  try {
    const types = await getActivityTypesService();

    successResponse(res, { types }, 'Activity types retrieved successfully');
  } catch(error){
    errorResponse(res, 'Failed to fetch activity types', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};

