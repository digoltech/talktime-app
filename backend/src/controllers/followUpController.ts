/* eslint-disable @typescript-eslint/no-explicit-any */
import { Request, Response } from 'express';

import { prisma } from '../configs/database';
import { createFollowUpService } from '../services/crm/followUpService';
import {
  successResponse,
  createdResponse,
  notFoundResponse,
  errorResponse,
  badRequestResponse,
} from '../utils/apiResponse';
import { buildExportPayload } from '../utils/exportFile';

export const createFollowUp = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;

    const user = await prisma.user.findUnique({
      where: { id: userId, isActive: true },
    });

    if (!user || !user.storeId || !userId) {
      badRequestResponse(res, 'Invalid user or store');
      return;
    }

    const followUp = await createFollowUpService({
      ...req.body,
      createdById: userId,
      storeId: user.storeId,
    });

    createdResponse(res, followUp, 'Follow-up created successfully');
  } catch (error) {
    errorResponse(res, 'Failed to create follow-up', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const listFollowUps = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const { due, status } = req.query;

    const where: any = {
      assignedToId: userId,
    };

    if (status) {
      where.status = status;
    }

    if (due === 'today') {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const end = new Date();
      end.setHours(23, 59, 59, 999);

      where.followUpDate = {
        gte: start,
        lte: end,
      };
    }

    const followUps = await prisma.followUp.findMany({
      where,
      orderBy: { followUpDate: 'asc' },
      include: {
        customer: {
          select: { id: true, name: true, phoneNumber: true },
        },
        lead: true,
      },
    });

    successResponse(res, { followUps }, 'Follow-ups retrieved');
  } catch (error) {
    errorResponse(res, 'Failed to fetch follow-ups', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const markFollowUpDone = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = Number(req.params.id);

    const followUp = await prisma.followUp.findUnique({ where: { id } });
    if (!followUp) {
      notFoundResponse(res, 'Follow-up not found');
      return;
    }

    await prisma.$transaction([
      prisma.followUp.update({
        where: { id },
        data: { status: 'COMPLETED' },
      }),
      prisma.customerActivity.create({
        data: {
          customerId: followUp.customerId,
          activityType: 'FOLLOW_UP_DONE',
          entity: 'FollowUp',
          entityId: id,
          description: 'Follow-up completed',
        },
      }),
    ]);

    successResponse(res, { id }, 'Follow-up marked as done');
  } catch (error) {
    errorResponse(res, 'Failed to update follow-up', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const rescheduleFollowUp = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = Number(req.params.id);
    const { followUpDate, note } = req.body;

    const followUp = await prisma.followUp.findUnique({ where: { id } });
    if (!followUp) {
      notFoundResponse(res, 'Follow-up not found');
      return;
    }

    await prisma.followUp.update({
      where: { id },
      data: {
        followUpDate: new Date(followUpDate),
        note,
        status: 'PENDING',
      },
    });

    successResponse(res, { id }, 'Follow-up rescheduled');
  } catch (error) {
    errorResponse(res, 'Failed to reschedule follow-up', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const getTodayFollowUps = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = req.user;

    if (!user?.storeId) {
      badRequestResponse(res, 'Invalid user or store');
      return;
    }

    const start = new Date();
    start.setHours(0, 0, 0, 0);

    const end = new Date();
    end.setHours(23, 59, 59, 999);

    const followUps = await prisma.followUp.findMany({
      where: {
        storeId: user.storeId,
        followUpDate: { gte: start, lte: end },
        status: 'PENDING',
        ...(user.role === 'EMPLOYEE' ? { assignedToId: user.id } : {}),
      },
      include: {
        customer: true,
        lead: true,
        assignedTo: { select: { id: true, name: true } },
      },
      orderBy: { followUpDate: 'asc' },
    });

    successResponse(res, { followUps }, 'Today follow-ups retrieved');
  } catch (error) {
    errorResponse(res, 'Failed to fetch today follow-ups', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const getOverdueFollowUps = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = req.user;

    if (!user?.storeId) {
      badRequestResponse(res, 'Invalid user or store');
      return;
    }

    const now = new Date();

    const followUps = await prisma.followUp.findMany({
      where: {
        storeId: user.storeId,
        followUpDate: { lt: now },
        status: 'PENDING',
        ...(user.role === 'EMPLOYEE' ? { assignedToId: user.id } : {}),
      },
      include: {
        customer: true,
        lead: true,
        assignedTo: { select: { id: true, name: true } },
      },
      orderBy: { followUpDate: 'asc' },
    });

    successResponse(res, { followUps }, 'Overdue follow-ups retrieved');
  } catch(error){
    errorResponse(res, 'Failed to fetch overdue follow-ups', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};

export const getMissedFollowUps = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = req.user;

    if (!user?.storeId) {
      badRequestResponse(res, 'Invalid user or store');
      return;
    }

    const followUps = await prisma.followUp.findMany({
      where: {
        storeId: user.storeId,
        status: 'MISSED',
        ...(user.role === 'EMPLOYEE' ? { assignedToId: user.id } : {}),
      },
      include: {
        customer: true,
        lead: true,
        assignedTo: { select: { id: true, name: true } },
      },
      orderBy: { followUpDate: 'desc' },
    });

    successResponse(res, { followUps }, 'Missed follow-ups retrieved');
  } catch (error) {
    errorResponse(res, 'Failed to fetch missed follow-ups', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const getFollowUpsByEmployee = async (req: Request, res: Response): Promise<void> => {
  try {
    const { employeeId } = req.params;

    if (!req.user?.storeId) {
      badRequestResponse(res, 'Invalid user or store');
      return;
    }

    const followUps = await prisma.followUp.findMany({
      where: {
        assignedToId: Number(employeeId),
        storeId: req.user.storeId,
      },
      include: {
        customer: true,
        lead: true,
      },
      orderBy: { followUpDate: 'asc' },
    });

    successResponse(res, { followUps }, 'Employee follow-ups retrieved');
  } catch (error) {
    errorResponse(res, 'Failed to fetch employee follow-ups', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const getFollowUpSummary = async (req: Request, res: Response): Promise<void> => {
  try {
    const storeId = req.user?.storeId;

    if (!storeId) {
      badRequestResponse(res, 'Invalid user or store');
      return;
    }

    const scope = {
      storeId,
      ...(req.user?.role === 'EMPLOYEE' ? { assignedToId: req.user.id } : {}),
    };

    const [pending, missed, completed] = await Promise.all([
      prisma.followUp.count({ where: { ...scope, status: 'PENDING' } }),
      prisma.followUp.count({ where: { ...scope, status: 'MISSED' } }),
      prisma.followUp.count({ where: { ...scope, status: 'COMPLETED' } }),
    ]);

    successResponse(
      res,
      { pending, missed, completed, total: pending + missed + completed },
      'Follow-up summary retrieved'
    );
  } catch (error) {
    errorResponse(res, 'Failed to fetch summary', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const exportFollowUps = async (req: Request, res: Response): Promise<void> => {
  try {
    const { bucket, format, search } = req.body as {
      bucket?: 'assigned' | 'today' | 'overdue' | 'missed';
      format: 'csv' | 'xlsx' | 'json';
      search?: string;
    };

    const storeId = req.user?.storeId;
    const userId = req.user?.id;
    const now = new Date();
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date();
    end.setHours(23, 59, 59, 999);

    const where: any = {
      isActive: true,
      ...(storeId ? { storeId } : {}),
    };

    if (bucket === 'assigned' && userId) {
      where.assignedToId = userId;
    } else if (bucket === 'today') {
      where.followUpDate = { gte: start, lte: end };
      where.status = 'PENDING';
    } else if (bucket === 'overdue') {
      where.followUpDate = { lt: now };
      where.status = 'PENDING';
    } else if (bucket === 'missed') {
      where.status = 'MISSED';
    }

    if (search?.trim()) {
      where.OR = [
        { note: { contains: search.trim(), mode: 'insensitive' } },
        { type: { contains: search.trim(), mode: 'insensitive' } },
        { status: { contains: search.trim(), mode: 'insensitive' } },
        { customer: { name: { contains: search.trim(), mode: 'insensitive' } } },
        { customer: { phoneNumber: { contains: search.trim(), mode: 'insensitive' } } },
        { assignedTo: { name: { contains: search.trim(), mode: 'insensitive' } } },
      ];
    }

    const followUps = await prisma.followUp.findMany({
      where,
      orderBy: { followUpDate: 'asc' },
      include: {
        customer: { select: { id: true, name: true, phoneNumber: true } },
        assignedTo: { select: { id: true, name: true } },
      },
    });

    const rows = followUps.map(item => ({
      followUpId: item.id,
      customerId: item.customerId,
      customerName: item.customer?.name ?? '',
      customerPhone: item.customer?.phoneNumber ?? '',
      assignedToId: item.assignedTo?.id ?? '',
      assignedToName: item.assignedTo?.name ?? '',
      note: item.note ?? '',
      type: item.type ?? '',
      status: item.status,
      followUpDate: new Date(item.followUpDate).toISOString(),
      createdAt: new Date(item.createdAt).toISOString(),
      updatedAt: new Date(item.updatedAt).toISOString(),
      storeId: item.storeId,
    }));

    successResponse(res, buildExportPayload(rows, format, 'followups-export'), 'Follow-ups exported successfully');
  } catch (error) {
    errorResponse(res, 'Failed to export follow-ups', 500, 'INTERNAL_ERROR', error as Error);
  }
};
