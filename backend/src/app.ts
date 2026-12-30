import express, { type Express, type Request, type Response } from 'express';

import { errorHandler } from './middlewares/errorHandler';
import { applyMiddleware } from './middlewares/index';
import { notFound } from './middlewares/notFound';
import healthRoute from './routes/healthRoute';
import route from './routes/index';
import whatsappWebhookRoute from './routes/whatsappWebhookRoute';

export function createApp(): Express {
  const app: Express = express();

  app.set('trust proxy', 3);

  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true, limit: '100kb' }));

  applyMiddleware(app);

  app.use('/api/v1/health', healthRoute);

  // WhatsApp webhook route (public - no auth, Meta needs to call it)
  app.use('/webhooks/whatsapp', whatsappWebhookRoute);

  app.use('/api/v1', route);

  app.get('/', (_req: Request, res: Response) => {
    res.send('Phew-Phew,  API is running! 🚀');
  });

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
