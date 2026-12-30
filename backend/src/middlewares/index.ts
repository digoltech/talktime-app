import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import { type Express } from 'express';
import helmet from 'helmet';
import hpp from 'hpp';
import morgan from 'morgan';

import { corsConfig } from '../configs/cors';
import { cspDirectives } from '../configs/csp';

import { brotliCompression } from './brotliCompression';
import { correlationId } from './correlationId';
import { rateLimiter } from './rateLimiter';
import { requestMetrics } from './requestMetrics';
import { defaultTimeout } from './timeout';

export const applyMiddleware = (app: Express): void => {
  // Correlation ID for request tracing (must be first)
  app.use(correlationId);

  app.use(cors(corsConfig));

  app.use(helmet());

  app.use(helmet.contentSecurityPolicy({ directives: cspDirectives }));

  app.use(helmet.frameguard({ action: 'deny' }));

  app.use(helmet.referrerPolicy({ policy: 'strict-origin-when-cross-origin' }));

  app.use(helmet.crossOriginResourcePolicy({ policy: 'same-site' }));

  app.use(hpp());

  app.disable('x-powered-by');

  app.use(cookieParser());

  app.use(brotliCompression);
  app.use(
    compression({
      threshold: 512,
      level: 6,
    })
  );

  app.use(rateLimiter);
  app.use(requestMetrics);

  // Request timeout (30s default)
  app.use(defaultTimeout);

  app.use(
    morgan('combined', {
      skip: (req, res) => res.statusCode < 400 && process.env.NODE_ENV === 'production',
    })
  );
};
