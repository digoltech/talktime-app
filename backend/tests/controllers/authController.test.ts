/* eslint-disable @typescript-eslint/no-explicit-any */
// Auth Controller Tests
import { describe, expect, it, jest } from '@jest/globals';

import * as authController from '../../src/controllers/authController.js';
import { prismaMock } from '../setup.js';
import { createMockRequest, createMockResponse, sampleUser } from '../utils/testHelpers.js';

// Mock email service
jest.mock('../../src/services/emailService', () => ({
  sendRegistrationOtpEmail: jest.fn<any>().mockResolvedValue(true),
  sendRegistrationSuccessEmail: jest.fn<any>().mockResolvedValue(true),
  sendResetPasswordOtpEmail: jest.fn<any>().mockResolvedValue(true),
  sendResetPasswordSuccessEmail: jest.fn<any>().mockResolvedValue(true),
}));

// Mock token utils
jest.mock('../../src/utils/tokenUtils', () => ({
  generateAccessToken: jest.fn<any>().mockReturnValue('mock-access-token'),
  generateRefreshToken: jest.fn<any>().mockReturnValue('mock-refresh-token'),
  hashToken: jest.fn<any>().mockImplementation((token: string) => `hashed:${token}`),
  verifyRefreshToken: jest.fn<any>().mockReturnValue({ userId: 1 }),
}));

// Mock bcrypt
jest.mock('bcrypt', () => ({
  hash: jest.fn<any>().mockResolvedValue('hashed-password'),
  compare: jest.fn<any>().mockResolvedValue(true),
}));

describe('AuthController', () => {
  describe('signup', () => {
    it('should create a new user and return 201', async () => {
      const req = createMockRequest({
        body: {
          name: 'Test User',
          email: 'test@example.com',
          phone: '1234567890',
          password: 'password123',
        },
      });
      const res = createMockResponse();

      prismaMock.user.findFirst.mockResolvedValue(null);
      prismaMock.user.create.mockResolvedValue(sampleUser() as any);

      await authController.signup(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: expect.any(String) })
      );
    });

    it('should return 409 if user already exists', async () => {
      const req = createMockRequest({
        body: {
          name: 'Test User',
          email: 'existing@example.com',
          phone: '1234567890',
          password: 'password123',
        },
      });
      const res = createMockResponse();

      prismaMock.user.findFirst.mockResolvedValue(sampleUser() as any);

      await authController.signup(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(409);
    });
  });

  describe('login', () => {
    it('should login successfully with valid credentials', async () => {
      const req = createMockRequest({
        body: {
          identifier: 'test@example.com',
          password: 'password123',
        },
      });
      const res = createMockResponse();

      prismaMock.user.findFirst.mockResolvedValue({
        ...sampleUser(),
        password: 'hashed-password',
        isVerified: true,
        otpVerified: true,
      } as any);
      prismaMock.user.update.mockResolvedValue({} as any);

      await authController.login(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: expect.objectContaining({
            accessToken: expect.any(String),
          }),
        })
      );
    });

    it('should return 401 if user not found', async () => {
      const req = createMockRequest({
        body: {
          identifier: 'nonexistent@example.com',
          password: 'password123',
        },
      });
      const res = createMockResponse();

      prismaMock.user.findFirst.mockResolvedValue(null);

      await authController.login(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(401);
    });
  });

  describe('logout', () => {
    it('should logout successfully', async () => {
      const req = createMockRequest({
        body: { refreshToken: 'valid-refresh-token' },
      });
      const res = createMockResponse();

      prismaMock.user.findFirst.mockResolvedValue(sampleUser() as any);
      prismaMock.user.update.mockResolvedValue({} as any);

      await authController.logout(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: expect.any(String) })
      );
    });
  });

  describe('refreshToken', () => {
    it('should refresh token successfully', async () => {
      const req = createMockRequest({
        body: { refreshToken: 'valid-refresh-token' },
      });
      const res = createMockResponse();

      prismaMock.user.findFirst.mockResolvedValue({
        id: 1,
        isActive: true,
        refreshToken: 'hashed:valid-refresh-token',
      } as any);
      prismaMock.user.update.mockResolvedValue({ id: 1 } as any);

      await authController.refreshToken(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(prismaMock.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 1 },
          data: { refreshToken: 'hashed:mock-refresh-token' },
        })
      );
    });

    it('should return 401 if no refresh token provided', async () => {
      const req = createMockRequest({ body: {} });
      const res = createMockResponse();

      prismaMock.user.findFirst.mockResolvedValue(null);

      await authController.refreshToken(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(401);
    });
  });

  describe('forgotPassword', () => {
    it('should send OTP for password reset', async () => {
      const req = createMockRequest({
        body: { email: 'test@example.com' },
      });
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue(sampleUser() as any);
      prismaMock.user.update.mockResolvedValue(sampleUser() as any);

      await authController.forgotPassword(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 404 if user not found', async () => {
      const req = createMockRequest({
        body: { email: 'nonexistent@example.com' },
      });
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue(null);

      await authController.forgotPassword(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });
});
