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
    // Connection pool logging for production debugging
    log: envConfig.NODE_ENV === 'production' ? ['error', 'warn'] : ['query', 'error', 'warn'],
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
