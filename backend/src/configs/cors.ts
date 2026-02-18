/* eslint-disable no-unused-vars */
import { envConfig } from './env';

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const allowedOrigins = envConfig.CORS_ALLOWED_ORIGINS
  ? envConfig.CORS_ALLOWED_ORIGINS.split(',').map((origin: string) => origin.trim())
  : ['https://localhost:3000', 'https://talktime.theonebranding.com'];

export const corsConfig = {
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
};
