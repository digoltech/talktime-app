import { Prisma, TaskStatus } from '@prisma/client';
import type { Request, Response } from 'express';

import { prisma } from '../configs/database';

const ALLOWED_INCLUDES = new Set([
  'kpis',
  'analytics',
  'recentSales',
  'inventory',
  'tasks',
  'discountRequests',
] as const);

type IncludeKey = 'kpis' | 'analytics' | 'recentSales' | 'inventory' | 'tasks' | 'discountRequests';
type Period = '7d' | '30d' | '90d' | '12m';

const DEFAULT_INCLUDES: IncludeKey[] = ['kpis', 'analytics'];
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 25;
const CACHE_TTL_SECONDS = 60;
const PERF_WARN_MS = 300;

const emptyTypeTotals = () => ({
  NEW_PHONE: { revenue: 0, quantity: 0, sales: 0 },
  OLD_PHONE: { revenue: 0, quantity: 0, sales: 0 },
  OTHER_INVENTORY: { revenue: 0, quantity: 0, sales: 0 },
});

const normalizeInventoryType = (inventoryType: string | null): keyof ReturnType<typeof emptyTypeTotals> => {
  if (inventoryType === 'NEW_PHONE') return 'NEW_PHONE';
  if (inventoryType === 'OLD_PHONE') return 'OLD_PHONE';
  return 'OTHER_INVENTORY';
};

const parseIncludes = (value: unknown): IncludeKey[] => {
  if (!value || typeof value !== 'string') return DEFAULT_INCLUDES;
  const tokens = value
    .split(',')
    .map((token) => token.trim())
    .filter(Boolean);

  if (!tokens.length) return DEFAULT_INCLUDES;

  const invalid = tokens.filter((token) => !ALLOWED_INCLUDES.has(token as IncludeKey));
  if (invalid.length) {
    throw new Error(`Invalid include value(s): ${invalid.join(', ')}`);
  }

  return [...new Set(tokens)] as IncludeKey[];
};

const parsePeriod = (value: unknown): Period => {
  if (!value) return '30d';
  if (value === '7d' || value === '30d' || value === '90d' || value === '12m') return value;
  throw new Error('Invalid period. Allowed: 7d, 30d, 90d, 12m');
};

const parseLimit = (value: unknown): number => {
  const raw = Number(value ?? DEFAULT_LIMIT);
  if (!Number.isFinite(raw) || raw < 1) {
    throw new Error('Invalid limit. Limit must be a positive number');
  }
  return Math.min(Math.floor(raw), MAX_LIMIT);
};

const resolvePeriodRange = (period: Period) => {
  const now = new Date();
  const start = new Date(now);

  if (period === '7d') {
    start.setDate(now.getDate() - 6);
  } else if (period === '30d') {
    start.setDate(now.getDate() - 29);
  } else if (period === '90d') {
    start.setDate(now.getDate() - 89);
  } else {
    start.setMonth(now.getMonth() - 11, 1);
  }

  start.setHours(0, 0, 0, 0);
  return { endDate: now, startDate: start };
};

const trendBucketFromPeriod = (period: Period): 'daily' | 'weekly' | 'monthly' => {
  if (period === '12m') return 'monthly';
  if (period === '90d') return 'weekly';
  return 'daily';
};

interface TrendRow {
  period: Date;
  inventoryType: string | null;
  totalRevenue: number;
  totalQuantity: number;
  totalSales: number;
}

interface MonthRow {
  year: number;
  month: number;
  inventoryType: string | null;
  totalRevenue: number;
  totalQuantity: number;
  totalSales: number;
}

const buildTrendData = (rows: TrendRow[], interval: 'daily' | 'weekly' | 'monthly') => {
  const grouped = new Map<
    string,
    {
      period: string;
      label: string;
      totalRevenue: number;
      totalQuantity: number;
      totalSales: number;
      byType: ReturnType<typeof emptyTypeTotals>;
    }
  >();

  for (const row of rows) {
    const key = row.period.toISOString().slice(0, 10);
    const existing = grouped.get(key) ?? {
      period: key,
      label: key,
      totalRevenue: 0,
      totalQuantity: 0,
      totalSales: 0,
      byType: emptyTypeTotals(),
    };

    const bucket = normalizeInventoryType(row.inventoryType);
    existing.totalRevenue += Number(row.totalRevenue || 0);
    existing.totalQuantity += Number(row.totalQuantity || 0);
    existing.totalSales += Number(row.totalSales || 0);
    existing.byType[bucket].revenue += Number(row.totalRevenue || 0);
    existing.byType[bucket].quantity += Number(row.totalQuantity || 0);
    existing.byType[bucket].sales += Number(row.totalSales || 0);
    grouped.set(key, existing);
  }

  const trends = Array.from(grouped.values()).sort((a, b) => a.period.localeCompare(b.period));
  const totalSummary = trends.reduce(
    (acc, trend) => {
      acc.totalRevenue += trend.totalRevenue;
      acc.totalQuantity += trend.totalQuantity;
      acc.totalSales += trend.totalSales;
      for (const bucket of Object.keys(acc.byType) as (keyof ReturnType<typeof emptyTypeTotals>)[]) {
        acc.byType[bucket].revenue += trend.byType[bucket].revenue;
        acc.byType[bucket].quantity += trend.byType[bucket].quantity;
        acc.byType[bucket].sales += trend.byType[bucket].sales;
      }
      return acc;
    },
    {
      totalRevenue: 0,
      totalQuantity: 0,
      totalSales: 0,
      byType: emptyTypeTotals(),
    },
  );

  return { interval, totalSummary, trends };
};

const buildMonthlyData = (rows: MonthRow[]) => {
  const grouped = new Map<
    string,
    {
      month: number;
      year: number;
      totalRevenue: number;
      totalQuantity: number;
      totalSales: number;
      byType: ReturnType<typeof emptyTypeTotals>;
    }
  >();

  for (const row of rows) {
    const key = `${row.year}-${String(row.month).padStart(2, '0')}`;
    const existing = grouped.get(key) ?? {
      month: row.month,
      year: row.year,
      totalRevenue: 0,
      totalQuantity: 0,
      totalSales: 0,
      byType: emptyTypeTotals(),
    };
    const bucket = normalizeInventoryType(row.inventoryType);

    existing.totalRevenue += Number(row.totalRevenue || 0);
    existing.totalQuantity += Number(row.totalQuantity || 0);
    existing.totalSales += Number(row.totalSales || 0);
    existing.byType[bucket].revenue += Number(row.totalRevenue || 0);
    existing.byType[bucket].quantity += Number(row.totalQuantity || 0);
    existing.byType[bucket].sales += Number(row.totalSales || 0);

    grouped.set(key, existing);
  }

  const sales = Array.from(grouped.values()).sort((a, b) => {
    if (a.year !== b.year) return a.year - b.year;
    return a.month - b.month;
  });

  return { sales };
};

const getScopedStoreId = (req: Request): number | null => {
  if (!req.user) return null;
  if (req.user.role === 'ADMIN') return null;
  return req.user.storeId ?? null;
};

const isDashboardQuery = (query: string) =>
  /from\s+"Sale"|from\s+"Task"|from\s+"DiscountRequest"|from\s+"NewPhone"|from\s+"OldPhone"/i.test(query);

export const getAdminDashboard = async (req: Request, res: Response): Promise<void> => {
  const startedAt = Date.now();
  const perfLabel = `[dashboard.admin]`;

  try {
    const includes = parseIncludes(req.query.include);
    const period = parsePeriod(req.query.period);
    const limit = parseLimit(req.query.limit);
    const scopedStoreId = getScopedStoreId(req);
    const { startDate, endDate } = resolvePeriodRange(period);
    const interval = trendBucketFromPeriod(period);

    if (req.user?.role !== 'ADMIN' && req.user?.role !== 'STORE_MANAGER') {
      res.status(403).json({ success: false, message: 'Access denied' });
      return;
    }

    if (req.user?.role !== 'ADMIN' && !scopedStoreId) {
      res.status(403).json({ success: false, message: 'Store assignment required' });
      return;
    }

    const whereSale: Prisma.SaleWhereInput = {
      isActive: true,
      createdAt: { gte: startDate, lte: endDate },
      ...(scopedStoreId ? { storeId: scopedStoreId } : {}),
    };

    const response: Record<string, unknown> = {
      meta: {
        generatedAt: new Date().toISOString(),
        cacheTtlSec: CACHE_TTL_SECONDS,
        partials: false,
        sectionErrors: {} as Record<string, string>,
      },
    };

    const safeLoad = async <T>(section: IncludeKey, loader: () => Promise<T>) => {
      try {
        response[section] = await loader();
      } catch (error) {
        const sectionErrors = (response.meta as { sectionErrors: Record<string, string> }).sectionErrors;
        sectionErrors[section] = (error as Error).message || 'Failed to load section';
        (response.meta as { partials: boolean }).partials = true;
      }
    };

    const tasks: Promise<void>[] = [];

    if (includes.includes('kpis')) {
      tasks.push(
        safeLoad('kpis', async () => {
          const [salesAgg, totalSales, totalNewPhones, totalOldPhones, pendingTasks, pendingDiscountRequests] =
            await prisma.$transaction([
              prisma.sale.aggregate({
                where: whereSale,
                _sum: { quantity: true, totalPrice: true },
              }),
              prisma.sale.count({ where: whereSale }),
              prisma.newPhone.count({
                where: { isActive: true, ...(scopedStoreId ? { storeId: scopedStoreId } : {}) },
              }),
              prisma.oldPhone.count({
                where: { isActive: true, ...(scopedStoreId ? { storeId: scopedStoreId } : {}) },
              }),
              prisma.task.count({
                where: {
                  isActive: true,
                  status: { in: [TaskStatus.PENDING, TaskStatus.IN_PROGRESS] },
                  ...(scopedStoreId ? { storeId: scopedStoreId } : {}),
                },
              }),
              prisma.discountRequest.count({
                where: {
                  isActive: true,
                  status: 'PENDING',
                  ...(scopedStoreId ? { storeId: scopedStoreId } : {}),
                },
              }),
            ]);

          return {
            period,
            startDate: startDate.toISOString(),
            endDate: endDate.toISOString(),
            totals: {
              totalSales,
              totalRevenue: Number(salesAgg._sum.totalPrice || 0),
              totalQuantity: Number(salesAgg._sum.quantity || 0),
            },
            inventory: {
              totalNewPhones,
              totalOldPhones,
            },
            pending: {
              tasks: pendingTasks,
              discountRequests: pendingDiscountRequests,
            },
          };
        }),
      );
    }

    if (includes.includes('analytics')) {
      tasks.push(
        safeLoad('analytics', async () => {
          const summaryRows = await prisma.sale.groupBy({
            by: ['storeId', 'inventoryType'],
            where: whereSale,
            _count: { id: true },
            _sum: { quantity: true, totalPrice: true },
          });

          const storeIds = summaryRows
            .map((row) => row.storeId)
            .filter((id): id is number => id !== null && id !== undefined);

          const stores = await prisma.store.findMany({
            where: { id: { in: storeIds }, isActive: true },
            select: { id: true, name: true },
          });
          const storeMap = new Map(stores.map((store) => [store.id, store.name]));

          const breakdown = summaryRows.map((row) => ({
            storeId: row.storeId,
            storeName: row.storeId ? storeMap.get(row.storeId) || 'Unknown Store' : 'Unknown Store',
            inventoryType: row.inventoryType || 'OTHER_INVENTORY',
            totalSales: row._count.id || 0,
            totalRevenue: Number(row._sum.totalPrice || 0),
            totalQuantity: Number(row._sum.quantity || 0),
          }));

          const summarize = (items: typeof breakdown) => ({
            totalSales: items.reduce((sum, item) => sum + item.totalSales, 0),
            totalRevenue: items.reduce((sum, item) => sum + item.totalRevenue, 0),
            totalQuantity: items.reduce((sum, item) => sum + item.totalQuantity, 0),
          });

          const oldPhone = breakdown.filter((item) => item.inventoryType === 'OLD_PHONE');
          const newPhone = breakdown.filter((item) => item.inventoryType === 'NEW_PHONE');
          const otherInventory = breakdown.filter(
            (item) => item.inventoryType !== 'OLD_PHONE' && item.inventoryType !== 'NEW_PHONE',
          );

          const periodSql = Prisma.raw(
            interval === 'weekly'
              ? `date_trunc('week', "createdAt")`
              : interval === 'monthly'
                ? `date_trunc('month', "createdAt")`
                : `date_trunc('day', "createdAt")`,
          );

          const scopedSaleFilter = scopedStoreId
            ? Prisma.sql`AND "storeId" = ${scopedStoreId}`
            : Prisma.empty;

          const trendRows = await prisma.$queryRaw<TrendRow[]>(Prisma.sql`
            SELECT
              ${periodSql}::date AS "period",
              "inventoryType"::text AS "inventoryType",
              COUNT(*)::int AS "totalSales",
              COALESCE(SUM("totalPrice"), 0)::double precision AS "totalRevenue",
              COALESCE(SUM("quantity"), 0)::int AS "totalQuantity"
            FROM "Sale"
            WHERE "isActive" = true
              AND "createdAt" >= ${startDate}
              AND "createdAt" <= ${endDate}
              ${scopedSaleFilter}
            GROUP BY 1, 2
            ORDER BY 1 ASC
          `);

          const currentYear = new Date().getFullYear();
          const yearStart = new Date(currentYear, 0, 1);
          const yearEnd = new Date(currentYear, 11, 31, 23, 59, 59, 999);

          const monthRows = await prisma.$queryRaw<MonthRow[]>(Prisma.sql`
            SELECT
              EXTRACT(YEAR FROM "createdAt")::int AS "year",
              EXTRACT(MONTH FROM "createdAt")::int AS "month",
              "inventoryType"::text AS "inventoryType",
              COUNT(*)::int AS "totalSales",
              COALESCE(SUM("totalPrice"), 0)::double precision AS "totalRevenue",
              COALESCE(SUM("quantity"), 0)::int AS "totalQuantity"
            FROM "Sale"
            WHERE "isActive" = true
              AND "createdAt" >= ${yearStart}
              AND "createdAt" <= ${yearEnd}
              ${scopedSaleFilter}
            GROUP BY 1, 2, 3
            ORDER BY 1 ASC, 2 ASC
          `);

          return {
            summary: {
              startDate: startDate.toISOString(),
              endDate: endDate.toISOString(),
              totalSummary: summarize(breakdown),
              breakdownByType: {
                oldPhone: { ...summarize(oldPhone), stores: oldPhone },
                newPhone: { ...summarize(newPhone), stores: newPhone },
                otherInventory: { ...summarize(otherInventory), stores: otherInventory },
              },
            },
            trends: buildTrendData(trendRows, interval),
            byMonth: buildMonthlyData(monthRows),
          };
        }),
      );
    }

    if (includes.includes('recentSales')) {
      tasks.push(
        safeLoad('recentSales', async () =>
          prisma.sale.findMany({
            where: { isActive: true, ...(scopedStoreId ? { storeId: scopedStoreId } : {}) },
            orderBy: { createdAt: 'desc' },
            take: limit,
            select: {
              id: true,
              status: true,
              totalPrice: true,
              quantity: true,
              createdAt: true,
              customer: { select: { id: true, name: true } },
            },
          }),
        ),
      );
    }

    if (includes.includes('inventory')) {
      tasks.push(
        safeLoad('inventory', async () => {
          const [newPhones, oldPhones] = await Promise.all([
            prisma.newPhone.findMany({
              where: { isActive: true, ...(scopedStoreId ? { storeId: scopedStoreId } : {}) },
              orderBy: { createdAt: 'desc' },
              take: limit,
              select: {
                id: true,
                brand: true,
                model: true,
                basePrice: true,
                basePhoto: true,
                createdAt: true,
              },
            }),
            prisma.oldPhone.findMany({
              where: { isActive: true, ...(scopedStoreId ? { storeId: scopedStoreId } : {}) },
              orderBy: { createdAt: 'desc' },
              take: limit,
              select: {
                id: true,
                brand: true,
                model: true,
                photos: true,
                finalPurchasePrice: true,
                createdAt: true,
              },
            }),
          ]);

          return { newPhones, oldPhones };
        }),
      );
    }

    if (includes.includes('tasks')) {
      tasks.push(
        safeLoad('tasks', async () =>
          prisma.task.findMany({
            where: {
              isActive: true,
              ...(scopedStoreId ? { storeId: scopedStoreId } : {}),
            },
            orderBy: { createdAt: 'desc' },
            take: limit,
            select: {
              id: true,
              title: true,
              description: true,
              priority: true,
              status: true,
              createdById: true,
              assignedToId: true,
              storeId: true,
              relatedEntity: true,
              relatedId: true,
              dueDate: true,
              resolvedAt: true,
              adminComment: true,
              isActive: true,
              createdAt: true,
              updatedAt: true,
            },
          }),
        ),
      );
    }

    if (includes.includes('discountRequests')) {
      tasks.push(
        safeLoad('discountRequests', async () =>
          prisma.discountRequest.findMany({
            where: {
              isActive: true,
              ...(scopedStoreId ? { storeId: scopedStoreId } : {}),
            },
            orderBy: { createdAt: 'desc' },
            take: Math.min(limit, 12),
            select: {
              id: true,
              inventoryType: true,
              inventoryId: true,
              customerName: true,
              originalPrice: true,
              requestedPrice: true,
              status: true,
              createdAt: true,
              store: { select: { id: true, name: true } },
              employee: { select: { id: true, name: true } },
            },
          }),
        ),
      );
    }

    await Promise.all(tasks);

    const payload = JSON.stringify(response);
    const duration = Date.now() - startedAt;
    const payloadBytes = Buffer.byteLength(payload);
    if (duration >= PERF_WARN_MS) {
      console.warn(`${perfLabel} slow request ${duration}ms, payload=${payloadBytes}B`);
    } else {
      console.info(`${perfLabel} ${duration}ms, payload=${payloadBytes}B`);
    }

    res.status(200).json(response);
  } catch (error) {
    const duration = Date.now() - startedAt;
    const message = (error as Error).message || 'Failed to load admin dashboard';
    const lowLevelQuery = message.toLowerCase().includes('query') && isDashboardQuery(message);
    if (duration >= PERF_WARN_MS || lowLevelQuery) {
      console.warn(`${perfLabel} failed in ${duration}ms: ${message}`);
    }
    res.status(400).json({ success: false, message });
  }
};
