import type { Server } from 'http';

import express, { type Express, type Request, type Response } from 'express';

import { connectToDatabase, prisma } from './configs/database';
import { envConfig } from './configs/env';
import { startCrons, stopCrons } from './cron';
import { errorHandler } from './middlewares/errorHandler';
import { applyMiddleware } from './middlewares/index';
import { notFound } from './middlewares/notFound';
import healthRoute from './routes/healthRoute';
import route from './routes/index';
import whatsappWebhookRoute from './routes/whatsappWebhookRoute';

const app: Express = express();

app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

app.set('trust proxy', 3);

let server: Server;

const initializeApp = async () => {
  try {
    const PORT = envConfig.PORT || 8000;

    await connectToDatabase();

    applyMiddleware(app);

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
      // Disconnect from database
      await prisma.$disconnect();
      console.info('🗄️  Database connection closed');
      console.info('✅ Graceful shutdown complete');
      process.exit(0);
    } catch (error) {
      console.error('❌ Error during shutdown:', error);
      process.exit(1);
    }
  });

  // Force close after 30 seconds
  setTimeout(() => {
    console.error('⏰ Forced shutdown after timeout');
    process.exit(1);
  }, 30000);
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

initializeApp();

app.use('/api/v1/health', healthRoute);

// WhatsApp webhook route (public - no auth, Meta needs to call it)
app.use('/webhooks/whatsapp', whatsappWebhookRoute);

app.use('/api/v1', route);

app.get('/', (_req: Request, res: Response) => {
  res.send('Phew-Phew,  API is running! 🚀');
});

app.use(notFound);
app.use(errorHandler);

export default app;
