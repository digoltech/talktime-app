import type { Request, Response } from 'express';

import { prisma } from '../configs/database';
import { errorResponse, successResponse, unauthorizedResponse } from '../utils/apiResponse';

export const listCustomerJourneys = async (req: Request, res: Response) => {
  try {
    const storeId = req.user?.storeId;
    if (!storeId) {
      unauthorizedResponse(res, 'Unauthorized');
      return;
    }

    const customerId = req.query.customerId ? Number(req.query.customerId) : undefined;
    const journeys = await prisma.customerJourney.findMany({
      where: {
        isActive: true,
        ...(storeId ? { storeId } : {}),
        ...(customerId ? { customerId } : {}),
      },
      include: {
        customer: { select: { id: true, name: true, phoneNumber: true } },
      },
      orderBy: { scheduledFor: 'asc' },
    });

    successResponse(res, { journeys }, 'Customer journeys loaded');
  } catch (error) {
    errorResponse(res, 'Failed to load customer journeys', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const completeCustomerJourney = async (req: Request, res: Response) => {
  try {
    const journeyId = Number(req.params.id);
    const storeId = req.user?.storeId;
    if (!storeId) {
      unauthorizedResponse(res, 'Unauthorized');
      return;
    }

    const journey = await prisma.customerJourney.findFirst({
      where: {
        id: journeyId,
        storeId,
        isActive: true,
      },
    });

    if (!journey) {
      errorResponse(res, 'Customer journey not found', 404, 'NOT_FOUND');
      return;
    }

    const updated = await prisma.customerJourney.update({
      where: { id: journey.id },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
      },
    });
    successResponse(res, updated, 'Customer journey completed');
  } catch (error) {
    errorResponse(res, 'Failed to complete customer journey', 500, 'INTERNAL_ERROR', error as Error);
  }
};
