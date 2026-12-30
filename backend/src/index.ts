import type { Server } from 'http';

import { createApp } from './app';
import { connectToDatabase, prisma } from './configs/database';
import { envConfig } from './configs/env';
import { startCrons, stopCrons } from './cron';
import { registerAllQueueHandlers } from './services/queueHandlers';

const app = createApp();

let server: Server;

const initializeApp = async () => {
  try {
    const PORT = envConfig.PORT || 8000;

    await connectToDatabase();
    registerAllQueueHandlers();

    server = app.listen(PORT, () => {
      // eslint-disable-next-line no-console
      console.log(`🚀 Server is running on port http://localhost:${PORT}`);
    });
    startCrons();
  } catch (error) {
    console.error('❌ Error initializing app:', error);
    process.exit(1);
  }
};

const gracefulShutdown = async (signal: string) => {
  console.info(`\n⚠️  ${signal} received. Shutting down gracefully...`);

  server?.close(async () => {
    console.info('📪 HTTP server closed');
    stopCrons();

    try {
      await prisma.$disconnect();
      console.info('🗄️  Database connection closed');
      console.info('✅ Graceful shutdown complete');
      process.exit(0);
    } catch (error) {
      console.error('❌ Error during shutdown:', error);
      process.exit(1);
    }
  });

  setTimeout(() => {
    console.error('⏰ Forced shutdown after timeout');
    process.exit(1);
  }, 30000);
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

initializeApp();

export default app;
