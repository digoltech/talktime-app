import { Prisma, PurchaseStatus } from '@prisma/client';
import type { Request, Response } from 'express';

import { prisma } from '../configs/database';
import { successResponse, errorResponse, badRequestResponse } from '../utils/apiResponse';

export const getTotalPurchasesByDate = async (req: Request, res: Response): Promise<void> => {
  try {
    const { date, storeId } = req.query as { date?: string; storeId?: string };

    const where: Prisma.OldPhoneWhereInput = {
      purchaseStatus: { in: [PurchaseStatus.APPROVED] },
      isPurchased: true,
      purchasedAt: { not: null },
    };

    if (storeId) {
      where.storeId = Number(storeId);
    }

    let groupByDate;
    if (date) {
      const startDate = new Date(date);
      const endDate = new Date(startDate);
      endDate.setDate(endDate.getDate() + 1);

      where.purchasedAt = {
        gte: startDate,
        lt: endDate,
      };

      const count = await prisma.oldPhone.count({ where });
      groupByDate = [{ date, count }];
    } else {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      where.purchasedAt = { gte: thirtyDaysAgo };

      const purchases = await prisma.oldPhone.groupBy({
        by: ['purchasedAt'],
        where,
        _count: { id: true },
        orderBy: { purchasedAt: 'asc' },
      });

      groupByDate = purchases.map((p) => ({
        date: p.purchasedAt?.toISOString().split('T')[0] || '',
        count: p._count.id,
      }));
    }

    successResponse(res, groupByDate, 'Total old phone purchases by date retrieved successfully');
  } catch(error){
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};

export const getTotalPurchasesByDateRange = async (req: Request, res: Response): Promise<void> => {
  try {
    const { startDate, endDate, storeId } = req.query as {
      startDate: string;
      endDate: string;
      storeId?: string;
    };

    if (!startDate || !endDate) {
      badRequestResponse(res, 'Start date and end date are required');
      return;
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    end.setDate(end.getDate() + 1);

    const where: Prisma.OldPhoneWhereInput = {
      purchaseStatus: { in: [PurchaseStatus.APPROVED] },
      isPurchased: true,
      purchasedAt: {
        gte: start,
        lt: end,
      },
    };

    if (storeId) {
      where.storeId = Number(storeId);
    }

    const purchases = await prisma.oldPhone.groupBy({
      by: ['purchasedAt'],
      where,
      _count: { id: true },
      orderBy: { purchasedAt: 'asc' },
    });

    const data = purchases.map((p) => ({
      date: p.purchasedAt?.toISOString().split('T')[0] || '',
      count: p._count.id,
    }));

    successResponse(res, data, 'Total old phone purchases by date range retrieved successfully');
  } catch (error) {
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const getPurchaseStatusCounts = async (req: Request, res: Response): Promise<void> => {
  try {
    const { storeId } = req.query as { storeId?: string };

    const where: Prisma.OldPhoneWhereInput = {};
    if (storeId) {
      where.storeId = Number(storeId);
    }

    const [approved, pending, rejected] = await Promise.all([
      prisma.oldPhone.count({
        where: { ...where, purchaseStatus: PurchaseStatus.APPROVED },
      }),
      prisma.oldPhone.count({
        where: { ...where, purchaseStatus: PurchaseStatus.PENDING },
      }),
      prisma.oldPhone.count({
        where: { ...where, purchaseStatus: PurchaseStatus.REJECTED },
      }),
    ]);

    successResponse(
      res,
      {
        approved,
        pending,
        rejected,
        total: approved + pending + rejected,
      },
      'Purchase status counts retrieved successfully'
    );
  } catch(error){
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};

export const getPurchaseByStore = async (req: Request, res: Response): Promise<void> => {
  try {
    const { storeId } = req.query as { storeId?: string };

    const where: Prisma.OldPhoneWhereInput = {};
    if (storeId) {
      where.storeId = Number(storeId);
    }

    const [approved, pending, rejected] = await Promise.all([
      prisma.oldPhone.count({ where: { ...where, purchaseStatus: PurchaseStatus.APPROVED } }),
      prisma.oldPhone.count({ where: { ...where, purchaseStatus: PurchaseStatus.PENDING } }),
      prisma.oldPhone.count({ where: { ...where, purchaseStatus: PurchaseStatus.REJECTED } }),
    ]);
    const total = approved + pending + rejected;

    let storeName = '';
    if (storeId) {
      const store = await prisma.store.findUnique({ where: { id: Number(storeId) } });
      if (store) {
        storeName = store.name;
      }
    } else {
      storeName = 'All Stores';
    }

    successResponse(
      res,
      {
        storeName,
        approved,
        pending,
        rejected,
        total,
      },
      'Purchase by store retrieved successfully'
    );
  } catch(error){
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};

