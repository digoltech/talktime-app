import type { Request, Response } from 'express';

import { badRequestResponse, errorResponse, successResponse, unauthorizedResponse } from '../utils/apiResponse';
import { buildActionCenter, getOpsRulesForStore, runOpsAutomation, updateOpsRulesForStore } from '../services/opsService';

export const getActionCenter = async (req: Request, res: Response) => {
  try {
    if (!req.user?.id) {
      unauthorizedResponse(res, 'Unauthorized');
      return;
    }

    const data = await buildActionCenter({
      id: req.user.id,
      role: req.user.role,
      storeId: req.user.storeId,
    });
    successResponse(res, data, 'Action center loaded');
  } catch (error) {
    errorResponse(res, 'Failed to load action center', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const getOpsRules = async (req: Request, res: Response) => {
  try {
    if (!req.user?.id) {
      unauthorizedResponse(res, 'Unauthorized');
      return;
    }

    const requestedStoreId = req.query.storeId ? Number(req.query.storeId) : req.user.storeId;
    if (req.query.storeId && Number.isNaN(requestedStoreId)) {
      badRequestResponse(res, 'Invalid storeId');
      return;
    }

    const data = await getOpsRulesForStore(requestedStoreId);
    successResponse(res, data, 'Ops rules loaded');
  } catch (error) {
    errorResponse(res, 'Failed to load ops rules', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const upsertOpsRules = async (req: Request, res: Response) => {
  try {
    if (!req.user?.id) {
      unauthorizedResponse(res, 'Unauthorized');
      return;
    }

    const record = await updateOpsRulesForStore({
      createdById: req.user.id,
      storeId: req.body.storeId ?? req.user.storeId,
      rules: req.body.rules,
    });
    successResponse(res, record, 'Ops rules updated');
  } catch (error) {
    errorResponse(res, 'Failed to update ops rules', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const runOpsAutomationHandler = async (req: Request, res: Response) => {
  try {
    if (!req.user?.id) {
      unauthorizedResponse(res, 'Unauthorized');
      return;
    }

    const summary = await runOpsAutomation({
      id: req.user.id,
      role: req.user.role,
      storeId: req.user.storeId,
    });
    successResponse(res, summary, 'Ops automation completed');
  } catch (error) {
    errorResponse(res, 'Failed to run ops automation', 500, 'INTERNAL_ERROR', error as Error);
  }
};
