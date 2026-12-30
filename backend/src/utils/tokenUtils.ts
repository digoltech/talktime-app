import crypto from 'crypto';

import jwt from 'jsonwebtoken';

import { envConfig } from '../configs/env';

const { ACCESS_SECRET_KEY, REFRESH_SECRET_KEY } = envConfig;
const JWT_VERIFY_OPTIONS: jwt.VerifyOptions = { algorithms: ['HS256'] };

export interface BaseTokenPayload {
  userId: number;
  iat?: number;
  exp?: number;
}
export interface AccessTokenPayload extends BaseTokenPayload {
  role: string;
}

export type RefreshTokenPayload = BaseTokenPayload;

export const hashToken = (token: string): string =>
  crypto.createHash('sha256').update(token).digest('hex');

export const generateAccessToken = (payload: AccessTokenPayload): string => {
  return jwt.sign(payload, ACCESS_SECRET_KEY, { algorithm: 'HS256', expiresIn: '1d' });
};

export const generateRefreshToken = (payload: RefreshTokenPayload): string => {
  return jwt.sign(payload, REFRESH_SECRET_KEY, { algorithm: 'HS256', expiresIn: '30d' });
};

export const verifyAccessToken = (token: string): AccessTokenPayload => {
  try {
    const decoded = jwt.verify(token, ACCESS_SECRET_KEY, JWT_VERIFY_OPTIONS) as AccessTokenPayload;
    return decoded;
  } catch (error) {
    throw new Error(`Invalid access token, ${(error as Error).message}`);
  }
};

export const verifyRefreshToken = (token: string): RefreshTokenPayload => {
  try {
    const decoded = jwt.verify(
      token,
      REFRESH_SECRET_KEY,
      JWT_VERIFY_OPTIONS
    ) as RefreshTokenPayload;
    if (decoded.exp && decoded.exp < Math.floor(Date.now() / 1000)) {
      throw new Error('Refresh token has expired');
    }
    return decoded;
  } catch (error) {
    throw new Error(`Invalid refresh token', ${(error as Error).message}`);
  }
};
