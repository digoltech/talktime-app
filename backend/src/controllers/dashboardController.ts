import { createHash } from 'crypto';

import { Prisma, TaskStatus } from '@prisma/client';
import type { Request, Response } from 'express';

import { prisma } from '../configs/database';
import { getSharedDashboardCache, setDashboardCache } from '../services/dashboardCacheService';
import {
  incrementDashboardCacheHit,
  incrementDashboardCacheMiss,
} from '../services/metricsService';
import { querySummaryDailyRows, querySummaryMonthlyRows } from '../services/salesSummaryService';
import { decodeCursor, encodeCursor } from '../utils/cursor';
import { requiredValue } from '../utils/ownValue';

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
const ROLE_ALLOWED_INCLUDES: Record<string, IncludeKey[]> = {
  ADMIN: ['kpis', 'analytics', 'recentSales', 'inventory', 'tasks', 'discountRequests'],
  STORE_MANAGER: ['kpis', 'analytics', 'recentSales', 'inventory', 'tasks', 'discountRequests'],
  EMPLOYEE: ['kpis', 'recentSales', 'inventory'],
};
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 25;
const CACHE_TTL_SECONDS = 60;
const PERF_WARN_MS = 300;
const PERF_CRITICAL_MS = 1000;

const normalizeInventoryType = (
  inventoryType: string | null
): 'NEW_PHONE' | 'OLD_PHONE' | 'OTHER_INVENTORY' => {
  if (inventoryType === 'NEW_PHONE') return 'NEW_PHONE';
  if (inventoryType === 'OLD_PHONE') return 'OLD_PHONE';
  return 'OTHER_INVENTORY';
};

const emptyTypeTotals = () => ({
  NEW_PHONE: { revenue: 0, quantity: 0, sales: 0 },
  OLD_PHONE: { revenue: 0, quantity: 0, sales: 0 },
  OTHER_INVENTORY: { revenue: 0, quantity: 0, sales: 0 },
});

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
  if (period === '7d') start.setDate(now.getDate() - 6);
  else if (period === '30d') start.setDate(now.getDate() - 29);
  else if (period === '90d') start.setDate(now.getDate() - 89);
  else start.setMonth(now.getMonth() - 11, 1);
  start.setHours(0, 0, 0, 0);
  return { endDate: now, startDate: start };
};

const trendBucketFromPeriod = (period: Period): 'daily' | 'weekly' | 'monthly' => {
  if (period === '12m') return 'monthly';
  if (period === '90d') return 'weekly';
  return 'daily';
};

const cacheKeyOf = ({
  includes,
  limit,
  period,
  role,
  scopedStoreId,
}: {
  role: string;
  scopedStoreId: number | null;
  includes: IncludeKey[];
  period: Period;
  limit: number;
}) =>
  `dashboard:${role}:${scopedStoreId || 'global'}:${includes.sort().join(',')}:${period}:${limit}`;

const makeEtag = (payload: Record<string, unknown>) =>
  `"${createHash('sha1').update(JSON.stringify(payload)).digest('hex')}"`;

const toDateKey = (value: Date) => value.toISOString().slice(0, 10);

const buildTrendDataFromDaily = (
  rows: {
    salesDate: Date;
    inventoryType: string;
    totalSales: number;
    totalQuantity: number;
    totalRevenue: number;
  }[],
  interval: 'daily' | 'weekly' | 'monthly'
) => {
  const grouped = new Map<
    string,
    {
      period: string;
      totalRevenue: number;
      totalQuantity: number;
      totalSales: number;
      byType: ReturnType<typeof emptyTypeTotals>;
    }
  >();

  for (const row of rows) {
    const date = new Date(row.salesDate);
    let key = toDateKey(date);
    if (interval === 'weekly') {
      const firstDay = new Date(date);
      firstDay.setUTCDate(date.getUTCDate() - firstDay.getUTCDay());
      key = toDateKey(firstDay);
    } else if (interval === 'monthly') {
      key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-01`;
    }

    const existing = grouped.get(key) || {
      period: key,
      totalRevenue: 0,
      totalQuantity: 0,
      totalSales: 0,
      byType: emptyTypeTotals(),
    };
    const bucket = normalizeInventoryType(row.inventoryType);
    existing.totalRevenue += Number(row.totalRevenue || 0);
    existing.totalQuantity += Number(row.totalQuantity || 0);
    existing.totalSales += Number(row.totalSales || 0);
    requiredValue(existing.byType, bucket).revenue += Number(row.totalRevenue || 0);
    requiredValue(existing.byType, bucket).quantity += Number(row.totalQuantity || 0);
    requiredValue(existing.byType, bucket).sales += Number(row.totalSales || 0);
    grouped.set(key, existing);
  }

  const trends = Array.from(grouped.values()).sort((a, b) => a.period.localeCompare(b.period));
  const totalSummary = trends.reduce(
    (acc, item) => {
      acc.totalRevenue += item.totalRevenue;
      acc.totalQuantity += item.totalQuantity;
      acc.totalSales += item.totalSales;
      for (const bucket of Object.keys(acc.byType) as (keyof ReturnType<
        typeof emptyTypeTotals
      >)[]) {
        requiredValue(acc.byType, bucket).revenue += requiredValue(item.byType, bucket).revenue;
        requiredValue(acc.byType, bucket).quantity += requiredValue(item.byType, bucket).quantity;
        requiredValue(acc.byType, bucket).sales += requiredValue(item.byType, bucket).sales;
      }
      return acc;
    },
    { totalRevenue: 0, totalQuantity: 0, totalSales: 0, byType: emptyTypeTotals() }
  );

  return { interval, totalSummary, trends };
};

const getScopedStoreId = (req: Request): number | null => {
  if (!req.user) return null;
  if (req.user.role === 'ADMIN') return null;
  return req.user.storeId ?? null;
};

const normalizeSectionCursor = (req: Request, key: string) =>
  String(req.query[`${key}Cursor`] || (key === 'recentSales' ? req.query.cursor || '' : '') || '');

const buildCursorWhere = (cursor: string, createdAtField = 'createdAt') => {
  const decoded = decodeCursor(cursor);
  if (!decoded) return undefined;
  return {
    OR: [
      { [createdAtField]: { lt: new Date(decoded.createdAt) } },
      { [createdAtField]: new Date(decoded.createdAt), id: { lt: decoded.id } },
    ],
  };
};

export const getAdminDashboard = async (req: Request, res: Response): Promise<void> => {
  const startedAt = Date.now();
  const role = req.user?.role || 'UNKNOWN';
  const scopedStoreId = getScopedStoreId(req);

  try {
    const requestedIncludes = parseIncludes(req.query.include);
    const period = parsePeriod(req.query.period);
    const limit = parseLimit(req.query.limit);
    const { startDate, endDate } = resolvePeriodRange(period);
    const interval = trendBucketFromPeriod(period);

    if (!req.user?.role || !ROLE_ALLOWED_INCLUDES[req.user.role]) {
      res.status(403).json({ success: false, message: 'Access denied' });
      return;
    }
    if (req.user.role !== 'ADMIN' && !scopedStoreId) {
      res.status(403).json({ success: false, message: 'Store assignment required' });
      return;
    }

    const roleAllowedSet = new Set(ROLE_ALLOWED_INCLUDES[req.user.role]);
    const disallowed = requestedIncludes.filter((include) => !roleAllowedSet.has(include));
    if (disallowed.length) {
      res.status(403).json({
        success: false,
        message: `Includes not allowed for role ${req.user.role}: ${disallowed.join(', ')}`,
      });
      return;
    }
    const includes = requestedIncludes.filter((include) => roleAllowedSet.has(include));

    const cacheKey = cacheKeyOf({
      includes,
      limit,
      period,
      role: req.user.role,
      scopedStoreId,
    });
    const ifNoneMatch = String(req.headers['if-none-match'] || '').trim();
    const cached = await getSharedDashboardCache(cacheKey);
    if (cached) {
      incrementDashboardCacheHit();
      res.setHeader('Cache-Control', 'private, max-age=0, must-revalidate');
      res.setHeader('ETag', cached.etag);
      if (ifNoneMatch && ifNoneMatch === cached.etag) {
        res.status(304).end();
        return;
      }
      res.status(200).json(cached.payload);
      return;
    }
    incrementDashboardCacheMiss();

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
        Object.assign(response, { [section]: await loader() });
      } catch (error) {
        (response.meta as { partials: boolean }).partials = true;
        Object.assign((response.meta as { sectionErrors: Record<string, string> }).sectionErrors, {
          [section]: (error as Error).message || 'Failed to load section',
        });
      }
    };

    const tasks: Promise<void>[] = [];

    if (includes.includes('kpis')) {
      tasks.push(
        safeLoad('kpis', async () => {
          const [
            salesAgg,
            totalSales,
            totalNewPhones,
            totalOldPhones,
            pendingTasks,
            pendingDiscountRequests,
          ] = await prisma.$transaction([
            prisma.sale.aggregate({ where: whereSale, _sum: { quantity: true, totalPrice: true } }),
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
            endDate: endDate.toISOString(),
            inventory: { totalNewPhones, totalOldPhones },
            pending: { discountRequests: pendingDiscountRequests, tasks: pendingTasks },
            period,
            startDate: startDate.toISOString(),
            totals: {
              totalQuantity: Number(salesAgg._sum.quantity || 0),
              totalRevenue: Number(salesAgg._sum.totalPrice || 0),
              totalSales,
            },
          };
        })
      );
    }

    if (includes.includes('analytics')) {
      tasks.push(
        safeLoad('analytics', async () => {
          const [dailyRows, monthlyRows] = await Promise.all([
            querySummaryDailyRows(scopedStoreId, startDate, endDate),
            querySummaryMonthlyRows(scopedStoreId, new Date().getFullYear()),
          ]);

          const uniqueStoreIds = Array.from(new Set(dailyRows.map((row) => row.storeId)));
          const stores = uniqueStoreIds.length
            ? await prisma.store.findMany({
                where: { id: { in: uniqueStoreIds }, isActive: true },
                select: { id: true, name: true },
              })
            : [];
          const storeNameMap = new Map(stores.map((store) => [store.id, store.name]));

          const summaryFromDaily = dailyRows.reduce(
            (acc, row) => {
              const bucket = normalizeInventoryType(row.inventoryType);
              acc.totalSummary.totalSales += row.totalSales;
              acc.totalSummary.totalQuantity += row.totalQuantity;
              acc.totalSummary.totalRevenue += row.totalRevenue;
              const slot = requiredValue(acc.breakdownByType, bucket);
              slot.totalSales += row.totalSales;
              slot.totalQuantity += row.totalQuantity;
              slot.totalRevenue += row.totalRevenue;
              const storeKey = `${row.storeId}-${bucket}`;
              const existingStore = acc.storeBreakdownMap.get(storeKey) || {
                storeId: row.storeId,
                storeName: storeNameMap.get(row.storeId) || 'Unknown Store',
                inventoryType: bucket,
                totalSales: 0,
                totalQuantity: 0,
                totalRevenue: 0,
              };
              existingStore.totalSales += row.totalSales;
              existingStore.totalQuantity += row.totalQuantity;
              existingStore.totalRevenue += row.totalRevenue;
              acc.storeBreakdownMap.set(storeKey, existingStore);
              return acc;
            },
            {
              totalSummary: { totalSales: 0, totalQuantity: 0, totalRevenue: 0 },
              breakdownByType: {
                NEW_PHONE: {
                  totalSales: 0,
                  totalQuantity: 0,
                  totalRevenue: 0,
                  stores: [] as unknown[],
                },
                OLD_PHONE: {
                  totalSales: 0,
                  totalQuantity: 0,
                  totalRevenue: 0,
                  stores: [] as unknown[],
                },
                OTHER_INVENTORY: {
                  totalSales: 0,
                  totalQuantity: 0,
                  totalRevenue: 0,
                  stores: [] as unknown[],
                },
              },
              storeBreakdownMap: new Map<
                string,
                {
                  storeId: number;
                  storeName: string;
                  inventoryType: string;
                  totalSales: number;
                  totalQuantity: number;
                  totalRevenue: number;
                }
              >(),
            }
          );

          if (!dailyRows.length) {
            const fallback = await prisma.sale.groupBy({
              by: ['inventoryType'],
              where: whereSale,
              _count: { id: true },
              _sum: { quantity: true, totalPrice: true },
            });
            for (const row of fallback) {
              const bucket = normalizeInventoryType(row.inventoryType);
              const sales = row._count.id || 0;
              const quantity = Number(row._sum.quantity || 0);
              const revenue = Number(row._sum.totalPrice || 0);
              summaryFromDaily.totalSummary.totalSales += sales;
              summaryFromDaily.totalSummary.totalQuantity += quantity;
              summaryFromDaily.totalSummary.totalRevenue += revenue;
              requiredValue(summaryFromDaily.breakdownByType, bucket).totalSales += sales;
              requiredValue(summaryFromDaily.breakdownByType, bucket).totalQuantity += quantity;
              requiredValue(summaryFromDaily.breakdownByType, bucket).totalRevenue += revenue;
            }
          }

          const breakdownStores = Array.from(summaryFromDaily.storeBreakdownMap.values());
          summaryFromDaily.breakdownByType.NEW_PHONE.stores = breakdownStores.filter(
            (item) => item.inventoryType === 'NEW_PHONE'
          );
          summaryFromDaily.breakdownByType.OLD_PHONE.stores = breakdownStores.filter(
            (item) => item.inventoryType === 'OLD_PHONE'
          );
          summaryFromDaily.breakdownByType.OTHER_INVENTORY.stores = breakdownStores.filter(
            (item) => item.inventoryType === 'OTHER_INVENTORY'
          );

          const trends = buildTrendDataFromDaily(
            dailyRows.map((row) => ({
              salesDate: row.salesDate,
              inventoryType: row.inventoryType,
              totalRevenue: row.totalRevenue,
              totalQuantity: row.totalQuantity,
              totalSales: row.totalSales,
            })),
            interval
          );

          const byMonthMap = new Map<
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

          for (const row of monthlyRows) {
            const month = row.yearMonth.getUTCMonth() + 1;
            const year = row.yearMonth.getUTCFullYear();
            const key = `${year}-${String(month).padStart(2, '0')}`;
            const existing = byMonthMap.get(key) || {
              month,
              year,
              totalRevenue: 0,
              totalQuantity: 0,
              totalSales: 0,
              byType: emptyTypeTotals(),
            };
            const bucket = normalizeInventoryType(row.inventoryType);
            existing.totalRevenue += row.totalRevenue;
            existing.totalQuantity += row.totalQuantity;
            existing.totalSales += row.totalSales;
            requiredValue(existing.byType, bucket).revenue += row.totalRevenue;
            requiredValue(existing.byType, bucket).quantity += row.totalQuantity;
            requiredValue(existing.byType, bucket).sales += row.totalSales;
            byMonthMap.set(key, existing);
          }

          return {
            byMonth: {
              sales: Array.from(byMonthMap.values()).sort((a, b) =>
                a.year === b.year ? a.month - b.month : a.year - b.year
              ),
            },
            summary: {
              breakdownByType: {
                newPhone: summaryFromDaily.breakdownByType.NEW_PHONE,
                oldPhone: summaryFromDaily.breakdownByType.OLD_PHONE,
                otherInventory: summaryFromDaily.breakdownByType.OTHER_INVENTORY,
              },
              endDate: endDate.toISOString(),
              startDate: startDate.toISOString(),
              totalSummary: summaryFromDaily.totalSummary,
            },
            trends,
          };
        })
      );
    }

    if (includes.includes('recentSales')) {
      tasks.push(
        safeLoad('recentSales', async () => {
          const cursor = normalizeSectionCursor(req, 'recentSales');
          const whereCursor = buildCursorWhere(cursor);
          const items = await prisma.sale.findMany({
            where: {
              isActive: true,
              ...(scopedStoreId ? { storeId: scopedStoreId } : {}),
              ...(whereCursor ? whereCursor : {}),
            },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            take: limit + 1,
            select: {
              id: true,
              status: true,
              totalPrice: true,
              quantity: true,
              createdAt: true,
              customer: { select: { id: true, name: true } },
            },
          });
          const hasNextPage = items.length > limit;
          const page = hasNextPage ? items.slice(0, limit) : items;
          const tail = page[page.length - 1];
          return {
            items: page,
            pageInfo: {
              hasNextPage,
              nextCursor: tail
                ? encodeCursor({ createdAt: tail.createdAt.toISOString(), id: tail.id })
                : null,
            },
          };
        })
      );
    }

    if (includes.includes('inventory')) {
      tasks.push(
        safeLoad('inventory', async () => {
          const cursor = normalizeSectionCursor(req, 'inventory');
          const whereCursor = buildCursorWhere(cursor);
          const [newRows, oldRows] = await Promise.all([
            prisma.newPhone.findMany({
              where: {
                isActive: true,
                ...(scopedStoreId ? { storeId: scopedStoreId } : {}),
                ...(whereCursor ? whereCursor : {}),
              },
              orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
              take: limit + 1,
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
              where: {
                isActive: true,
                ...(scopedStoreId ? { storeId: scopedStoreId } : {}),
                ...(whereCursor ? whereCursor : {}),
              },
              orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
              take: limit + 1,
              select: {
                id: true,
                brand: true,
                model: true,
                finalPurchasePrice: true,
                photos: true,
                createdAt: true,
              },
            }),
          ]);

          const hasNextPage = newRows.length > limit || oldRows.length > limit;
          const newPhones = newRows.slice(0, limit);
          const oldPhones = oldRows.slice(0, limit);
          const tails = [...newPhones, ...oldPhones].sort((a, b) =>
            a.createdAt.getTime() === b.createdAt.getTime()
              ? b.id - a.id
              : b.createdAt.getTime() - a.createdAt.getTime()
          );
          const tail = tails[tails.length - 1];

          return {
            items: { newPhones, oldPhones },
            pageInfo: {
              hasNextPage,
              nextCursor: tail
                ? encodeCursor({ createdAt: tail.createdAt.toISOString(), id: tail.id })
                : null,
            },
          };
        })
      );
    }

    if (includes.includes('tasks')) {
      tasks.push(
        safeLoad('tasks', async () => {
          const cursor = normalizeSectionCursor(req, 'tasks');
          const whereCursor = buildCursorWhere(cursor);
          const items = await prisma.task.findMany({
            where: {
              isActive: true,
              ...(scopedStoreId ? { storeId: scopedStoreId } : {}),
              ...(whereCursor ? whereCursor : {}),
            },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            take: limit + 1,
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
          });
          const hasNextPage = items.length > limit;
          const page = hasNextPage ? items.slice(0, limit) : items;
          const tail = page[page.length - 1];
          return {
            items: page,
            pageInfo: {
              hasNextPage,
              nextCursor: tail
                ? encodeCursor({ createdAt: tail.createdAt.toISOString(), id: tail.id })
                : null,
            },
          };
        })
      );
    }

    if (includes.includes('discountRequests')) {
      tasks.push(
        safeLoad('discountRequests', async () => {
          const cursor = normalizeSectionCursor(req, 'discountRequests');
          const whereCursor = buildCursorWhere(cursor);
          const items = await prisma.discountRequest.findMany({
            where: {
              isActive: true,
              ...(scopedStoreId ? { storeId: scopedStoreId } : {}),
              ...(whereCursor ? whereCursor : {}),
            },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            take: Math.min(limit + 1, 15),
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
          });
          const hasNextPage = items.length > limit;
          const page = hasNextPage ? items.slice(0, limit) : items;
          const tail = page[page.length - 1];
          return {
            items: page,
            pageInfo: {
              hasNextPage,
              nextCursor: tail
                ? encodeCursor({ createdAt: tail.createdAt.toISOString(), id: tail.id })
                : null,
            },
          };
        })
      );
    }

    await Promise.all(tasks);
    const etag = makeEtag(response);
    setDashboardCache(cacheKey, response, etag, CACHE_TTL_SECONDS * 1000);

    res.setHeader('Cache-Control', 'private, max-age=0, must-revalidate');
    res.setHeader('ETag', etag);
    if (ifNoneMatch && ifNoneMatch === etag) {
      res.status(304).end();
      return;
    }

    const duration = Date.now() - startedAt;
    const logPayload = {
      correlationId: req.correlationId || null,
      durationMs: duration,
      endpoint: req.originalUrl,
      role,
      storeId: scopedStoreId,
      userId: req.user?.id || null,
    };
    if (duration >= PERF_CRITICAL_MS) console.error('[dashboard.admin.critical]', logPayload);
    else if (duration >= PERF_WARN_MS) console.warn('[dashboard.admin.warn]', logPayload);
    else console.info('[dashboard.admin.ok]', logPayload);

    res.status(200).json(response);
  } catch (error) {
    const duration = Date.now() - startedAt;
    const message = (error as Error).message || 'Failed to load dashboard';
    const logPayload = {
      correlationId: req.correlationId || null,
      durationMs: duration,
      endpoint: req.originalUrl,
      error: message,
      role,
      storeId: scopedStoreId,
      userId: req.user?.id || null,
    };
    if (duration >= PERF_CRITICAL_MS) console.error('[dashboard.admin.error.critical]', logPayload);
    else console.warn('[dashboard.admin.error]', logPayload);
    res.status(400).json({ success: false, message });
  }
};
