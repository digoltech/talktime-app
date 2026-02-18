import type { Request, Response, NextFunction } from 'express';

declare module 'express' {
  interface Request {
    clientIp?: string;
  }
}

const normalizeIp = (ip: string): string => {
  const normalized = ip.startsWith('::ffff:') ? ip.replace('::ffff:', '') : ip;
  return normalized;
};

export const extractIp = (req: Request, _res: Response, next: NextFunction): void => {
  const headerIp =
    req.headers['cf-connecting-ip'] || req.headers['x-real-ip'] || req.headers['x-forwarded-for'];
  const rawIp = typeof headerIp === 'string' ? headerIp.split(',')[0] : req.socket.remoteAddress;

  req.clientIp = rawIp ? normalizeIp(rawIp) : 'UNKNOWN';
  next();
};
