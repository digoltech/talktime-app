import { InventoryType, Prisma } from '@prisma/client';

import { prisma } from '../configs/database';

const toUtcDateOnly = (value: Date) => new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
const toMonthStart = (value: Date) => new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), 1));

export const enqueueSalesSummaryRefresh = async (storeId: number, salesDate: Date) => {
  const dateOnly = toUtcDateOnly(salesDate);
  await prisma.salesSummaryRefreshTask.upsert({
    where: {
      storeId_salesDate_status: {
        storeId,
        salesDate: dateOnly,
        status: 'PENDING',
      },
    },
    update: {
      updatedAt: new Date(),
    },
    create: {
      storeId,
      salesDate: dateOnly,
      status: 'PENDING',
      attempts: 0,
    },
  });
};

const aggregateByStoreDate = async (storeId: number, salesDate: Date) => {
  const start = toUtcDateOnly(salesDate);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);

  const rows = await prisma.sale.groupBy({
    by: ['inventoryType'],
    where: {
      isActive: true,
      storeId,
      createdAt: {
        gte: start,
        lt: end,
      },
    },
    _count: { id: true },
    _sum: { quantity: true, totalPrice: true },
  });

  const map = new Map<InventoryType, { totalSales: number; totalQuantity: number; totalRevenue: number }>();
  for (const row of rows) {
    const key = row.inventoryType ?? InventoryType.OTHER_INVENTORY;
    map.set(key, {
      totalSales: row._count.id || 0,
      totalQuantity: Number(row._sum.quantity || 0),
      totalRevenue: Number(row._sum.totalPrice || 0),
    });
  }
  return map;
};

const refreshDailyForStoreDate = async (storeId: number, salesDate: Date) => {
  const aggregated = await aggregateByStoreDate(storeId, salesDate);
  const dateOnly = toUtcDateOnly(salesDate);

  await prisma.dailyStoreSales.deleteMany({
    where: { storeId, salesDate: dateOnly },
  });

  if (!aggregated.size) return;

  await prisma.dailyStoreSales.createMany({
    data: Array.from(aggregated.entries()).map(([inventoryType, totals]) => ({
      storeId,
      salesDate: dateOnly,
      inventoryType,
      totalSales: totals.totalSales,
      totalQuantity: totals.totalQuantity,
      totalRevenue: totals.totalRevenue,
    })),
  });
};

const refreshMonthlyForStoreMonth = async (storeId: number, anyDateInMonth: Date) => {
  const monthStart = toMonthStart(anyDateInMonth);
  const nextMonth = new Date(monthStart);
  nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);

  const rows = await prisma.sale.groupBy({
    by: ['inventoryType'],
    where: {
      isActive: true,
      storeId,
      createdAt: {
        gte: monthStart,
        lt: nextMonth,
      },
    },
    _count: { id: true },
    _sum: { quantity: true, totalPrice: true },
  });

  await prisma.monthlyStoreSales.deleteMany({
    where: { storeId, yearMonth: monthStart },
  });

  if (!rows.length) return;

  await prisma.monthlyStoreSales.createMany({
    data: rows.map((row) => ({
      storeId,
      yearMonth: monthStart,
      inventoryType: row.inventoryType ?? InventoryType.OTHER_INVENTORY,
      totalSales: row._count.id || 0,
      totalQuantity: Number(row._sum.quantity || 0),
      totalRevenue: Number(row._sum.totalPrice || 0),
    })),
  });
};

export const recomputeSalesSummaryForStoreDate = async (storeId: number, salesDate: Date) => {
  await refreshDailyForStoreDate(storeId, salesDate);
  await refreshMonthlyForStoreMonth(storeId, salesDate);
};

export const processPendingSalesSummaryRefreshTasks = async (batchSize = 100) => {
  const tasks = await prisma.salesSummaryRefreshTask.findMany({
    where: { status: 'PENDING' },
    orderBy: { createdAt: 'asc' },
    take: batchSize,
  });

  for (const task of tasks) {
    try {
      await prisma.salesSummaryRefreshTask.update({
        where: { id: task.id },
        data: {
          status: 'PROCESSING',
          attempts: { increment: 1 },
          error: null,
        },
      });

      await recomputeSalesSummaryForStoreDate(task.storeId, task.salesDate);

      await prisma.salesSummaryRefreshTask.update({
        where: { id: task.id },
        data: {
          status: 'COMPLETED',
        },
      });
    } catch (error) {
      await prisma.salesSummaryRefreshTask.update({
        where: { id: task.id },
        data: {
          status: task.attempts >= 3 ? 'FAILED' : 'PENDING',
          error: (error as Error).message,
        },
      });
    }
  }
};

export const runNightlySalesSummaryReconcile = async () => {
  const stores = await prisma.store.findMany({
    where: { isActive: true },
    select: { id: true },
  });
  const today = new Date();

  for (let i = 0; i < 35; i += 1) {
    const target = new Date(today);
    target.setUTCDate(target.getUTCDate() - i);
    for (const store of stores) {
      await recomputeSalesSummaryForStoreDate(store.id, target);
    }
  }
};

export const runSalesSummaryBackfill = async () => {
  const minDate = await prisma.sale.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: 'asc' },
    select: { createdAt: true },
  });
  if (!minDate) return;

  const stores = await prisma.store.findMany({
    where: { isActive: true },
    select: { id: true },
  });

  const cursor = toUtcDateOnly(minDate.createdAt);
  const end = toUtcDateOnly(new Date());
  while (cursor <= end) {
    for (const store of stores) {
      await recomputeSalesSummaryForStoreDate(store.id, cursor);
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
};

export const querySummaryDailyRows = async (
  storeId: number | null,
  startDate: Date,
  endDate: Date,
) =>
  prisma.dailyStoreSales.findMany({
    where: {
      ...(storeId ? { storeId } : {}),
      salesDate: {
        gte: toUtcDateOnly(startDate),
        lte: toUtcDateOnly(endDate),
      },
    },
    orderBy: [{ salesDate: 'asc' }, { storeId: 'asc' }],
  });

export const querySummaryMonthlyRows = async (storeId: number | null, year: number) =>
  prisma.monthlyStoreSales.findMany({
    where: {
      ...(storeId ? { storeId } : {}),
      yearMonth: {
        gte: new Date(Date.UTC(year, 0, 1)),
        lte: new Date(Date.UTC(year, 11, 1)),
      },
    },
    orderBy: [{ yearMonth: 'asc' }, { storeId: 'asc' }],
  });

