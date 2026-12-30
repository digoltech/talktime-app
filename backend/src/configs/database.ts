import { PrismaClient } from '@prisma/client';

import { withSpan } from '../observability/tracer';
import { invalidateDashboardCache } from '../services/dashboardCacheService';

import { envConfig } from './env';

declare global {
  var prisma: PrismaClient | undefined;
}

const DATABASE_URL = envConfig.DATABASE_URL;

const prisma =
  global.prisma ||
  new PrismaClient({
    datasources: {
      db: {
        url: envConfig.DATABASE_URL,
      },
    },
    // Keep error/warn logs + query timing for dashboard performance diagnostics.
    log: [
      { emit: 'stdout', level: 'error' },
      { emit: 'stdout', level: 'warn' },
    ],
  });

const SLOW_DASHBOARD_QUERY_MS = 300;
const DASHBOARD_MODELS = new Set(['Sale', 'Task', 'DiscountRequest', 'NewPhone', 'OldPhone']);
const SALE_MUTATION_ACTIONS = new Set([
  'create',
  'createMany',
  'update',
  'updateMany',
  'upsert',
  'delete',
  'deleteMany',
]);
const toDateOnly = (date: Date) =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

prisma.$use(async (params, next) => {
  const startedAt = Date.now();
  const spanName = `db.${params.model || 'raw'}.${params.action}`;
  const result = await withSpan(
    spanName,
    { 'db.action': params.action, 'db.model': params.model ?? 'raw' },
    () => next(params)
  );
  const duration = Date.now() - startedAt;
  if (duration >= SLOW_DASHBOARD_QUERY_MS && params.model && DASHBOARD_MODELS.has(params.model)) {
    console.warn(`[db.slow-query] ${params.model}.${params.action} ${duration}ms`);
  }

  if (
    params.model &&
    DASHBOARD_MODELS.has(params.model) &&
    SALE_MUTATION_ACTIONS.has(params.action)
  ) {
    invalidateDashboardCache();
  }

  if (params.model === 'Sale' && SALE_MUTATION_ACTIONS.has(params.action)) {
    try {
      const rows = Array.isArray(result) ? result : [result];
      for (const row of rows) {
        const storeId = Number((row as { storeId?: number })?.storeId || 0);
        const createdAtValue = (row as { createdAt?: Date })?.createdAt;
        const createdAt = createdAtValue instanceof Date ? createdAtValue : new Date();
        if (!storeId) continue;
        await prisma.salesSummaryRefreshTask.upsert({
          where: {
            storeId_salesDate_status: {
              storeId,
              salesDate: toDateOnly(createdAt),
              status: 'PENDING',
            },
          },
          update: {
            updatedAt: new Date(),
          },
          create: {
            storeId,
            salesDate: toDateOnly(createdAt),
            status: 'PENDING',
            attempts: 0,
          },
        });
      }
    } catch (error) {
      console.warn(
        '[db.summary-refresh-queue] failed to enqueue refresh task',
        (error as Error).message
      );
    }
  }

  return result;
});

if (process.env.NODE_ENV !== 'production') {
  global.prisma = prisma;
}

const connectToDatabase = async (): Promise<void> => {
  try {
    await prisma.$connect();
    // eslint-disable-next-line no-console
    console.log(`\n✅ Connected to database at:, ${DATABASE_URL.split('@')[1]}\n`);
  } catch (err) {
    console.error('❌ Database connection failed:', err);
    process.exit(1);
  }
};

export { prisma, connectToDatabase };
