import { TaskPriority } from '@prisma/client';
import type { Request, Response } from 'express';

import { getAuditLogs as getLogsService } from '../services/auditService';

export const getAuditLogs = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      page = '1',
      limit = '20',
      storeId,
      userId,
      action,
      entity,
      priority,
      startDate,
      endDate,
    } = req.query as any;

    // Build filters
    const filters: any = {
      page: Number(page),
      limit: Number(limit),
      action,
      entity,
      priority: priority as TaskPriority,
    };

    if (storeId) filters.storeId = Number(storeId);
    if (userId) filters.userId = Number(userId);
    if (startDate) filters.startDate = new Date(startDate);
    if (endDate) filters.endDate = new Date(endDate);

    // If user is restricted to a store (e.g., Store Manager), force storeId
    if (req.user?.role === 'STORE_MANAGER' && req.user?.storeId) {
        filters.storeId = req.user.storeId;
    }

    const result = await getLogsService(filters);

    res.status(200).json({
      message: 'Audit logs retrieved successfully',
      ...result,
    });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};
