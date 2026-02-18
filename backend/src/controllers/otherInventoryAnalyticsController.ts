import { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';

import { prisma } from '../configs/database';
import { successResponse, errorResponse, badRequestResponse } from '../utils/apiResponse';
import { SaleStatus } from '../utils/constants';

export const getSalesByDate = async (req: Request, res: Response): Promise<void> => {
  try {
    const { date, storeId, type } = req.query as { date?: string; storeId?: string; type?: string };

    const where: Prisma.SaleWhereInput = {
      inventoryType: { notIn: ['NEW_PHONE', 'OLD_PHONE'] },
      isActive: true,
    };

    if (storeId) {
      where.storeId = Number(storeId);
    }

    if (type) {
      where.inventoryType = type as Prisma.EnumInventoryTypeFilter;
    }

    let groupByDate;
    if (date) {
      const startDate = new Date(date);
      const endDate = new Date(startDate);
      endDate.setDate(endDate.getDate() + 1);

      where.createdAt = {
        gte: startDate,
        lt: endDate,
      };

      const count = await prisma.sale.count({ where });
      const totalRevenue = await prisma.sale.aggregate({
        where,
        _sum: { totalPrice: true },
      });

      groupByDate = [{ date, count, totalRevenue: totalRevenue._sum.totalPrice || 0 }];
    } else {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      where.createdAt = { gte: thirtyDaysAgo };

      const sales = await prisma.sale.groupBy({
        by: ['createdAt'],
        where,
        _count: { id: true },
        _sum: { totalPrice: true },
        orderBy: { createdAt: 'asc' },
      });

      groupByDate = sales.map((s) => ({
        date: s.createdAt?.toISOString().split('T')[0] || '',
        count: s._count.id,
        totalRevenue: s._sum.totalPrice || 0,
      }));
    }

    successResponse(res, groupByDate, 'Other inventory sales by date retrieved successfully');
  } catch(error){
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};

export const getSalesByDateRange = async (req: Request, res: Response): Promise<void> => {
  try {
    const { startDate, endDate, storeId, type } = req.query as {
      startDate: string;
      endDate: string;
      storeId?: string;
      type?: string;
    };

    if (!startDate || !endDate) {
      badRequestResponse(res, 'Start date and end date are required');
      return;
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    end.setDate(end.getDate() + 1);

    const where: Prisma.SaleWhereInput = {
      inventoryType: { notIn: ['NEW_PHONE', 'OLD_PHONE'] },
      isActive: true,
      createdAt: {
        gte: start,
        lt: end,
      },
    };

    if (storeId) {
      where.storeId = Number(storeId);
    }

    if (type) {
      where.inventoryType = type as Prisma.EnumInventoryTypeFilter;
    }

    const sales = await prisma.sale.groupBy({
      by: ['createdAt'],
      where,
      _count: { id: true },
      _sum: { totalPrice: true },
      orderBy: { createdAt: 'asc' },
    });

    const data = sales.map((s) => ({
      date: s.createdAt?.toISOString().split('T')[0] || '',
      count: s._count.id,
      totalRevenue: s._sum.totalPrice || 0,
    }));

    successResponse(res, data, 'Other inventory sales by date range retrieved successfully');
  } catch(error){
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const getSalesStatusCounts = async (req: Request, res: Response): Promise<void> => {
  try {
    const { storeId, type } = req.query as { storeId?: string; type?: string };

    const where: Prisma.SaleWhereInput = {
      inventoryType: { notIn: ['NEW_PHONE', 'OLD_PHONE'] },
      isActive: true,
    };

    if (storeId) {
      where.storeId = Number(storeId);
    }

    if (type) {
      where.inventoryType = type as Prisma.EnumInventoryTypeFilter;
    }

    const [completed, pending, cancelled, totalRevenue] = await Promise.all([
      prisma.sale.count({
        where: { ...where, status: SaleStatus.COMPLETED },
      }),
      prisma.sale.count({
        where: { ...where, status: SaleStatus.PENDING },
      }),
      prisma.sale.count({
        where: { ...where, status: SaleStatus.CANCELLED },
      }),
      prisma.sale.aggregate({
        where: { ...where, status: SaleStatus.COMPLETED },
        _sum: { totalPrice: true },
      }),
    ]);

    successResponse(
      res,
      {
        completed,
        pending,
        cancelled,
        total: completed + pending + cancelled,
        totalRevenue: totalRevenue._sum.totalPrice || 0,
      },
      'Other inventory sales status counts retrieved successfully'
    );
  } catch(error){
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};

export const getSalesByStore = async (req: Request, res: Response): Promise<void> => {
  try {
    const { storeId, type } = req.query as { storeId?: string; type?: string };

    const where: Prisma.SaleWhereInput = {
      inventoryType: { notIn: ['NEW_PHONE', 'OLD_PHONE'] },
      isActive: true,
    };

    if (storeId) {
      where.storeId = Number(storeId);
    }

    if (type) {
      where.inventoryType = type as Prisma.EnumInventoryTypeFilter;
    }

    const [completed, pending, cancelled, totalRevenue] = await Promise.all([
      prisma.sale.count({ where: { ...where, status: SaleStatus.COMPLETED } }),
      prisma.sale.count({ where: { ...where, status: SaleStatus.PENDING } }),
      prisma.sale.count({ where: { ...where, status: SaleStatus.CANCELLED } }),
      prisma.sale.aggregate({
        where: { ...where, status: SaleStatus.COMPLETED },
        _sum: { totalPrice: true },
      }),
    ]);

    const total = completed + pending + cancelled;

    let storeName = 'All Stores';
    if (storeId) {
      const store = await prisma.store.findUnique({ where: { id: Number(storeId) } });
      if (store) {
        storeName = store.name;
      }
    }

    successResponse(
      res,
      {
        storeName,
        completed,
        pending,
        cancelled,
        total,
        totalRevenue: totalRevenue._sum.totalPrice || 0,
      },
      'Other inventory sales by store retrieved successfully'
    );
  } catch(error){
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};

