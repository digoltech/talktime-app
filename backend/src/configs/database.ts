import { PrismaClient } from '@prisma/client';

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

prisma.$use(async (params, next) => {
  const startedAt = Date.now();
  const result = await next(params);
  const duration = Date.now() - startedAt;
  if (duration >= SLOW_DASHBOARD_QUERY_MS && params.model && DASHBOARD_MODELS.has(params.model)) {
    console.warn(`[db.slow-query] ${params.model}.${params.action} ${duration}ms`);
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
