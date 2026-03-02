/* eslint-disable @typescript-eslint/no-explicit-any */

// User Controller Tests
import { describe, expect, it, jest } from '@jest/globals';

import * as userController from '../../src/controllers/userController';
import { prismaMock } from '../setup';
import {
  createMockRequest,
  createMockResponse,
  createAuthenticatedRequest,
  sampleUser,
  sampleStore,
} from '../utils/testHelpers';

// Mock bcrypt
jest.mock('bcrypt', () => {
  const hash = jest.fn() as any;
  hash.mockResolvedValue('hashed-password');

  const compare = jest.fn() as any;
  compare.mockResolvedValue(true);

  return { hash, compare };
});

describe('UserController', () => {
  describe('addUser', () => {
    it('should create a user and return 201', async () => {
      const req = createMockRequest({
        body: {
          name: 'New User',
          email: 'newuser@example.com',
          phone: '1234567890',
          password: 'password123',
          role: 'STAFF',
          storeId: 1,
        },
      });
      const res = createMockResponse();

      prismaMock.user.findFirst.mockResolvedValue(null);
      prismaMock.store.findUnique.mockResolvedValue(sampleStore() as any);
      prismaMock.user.create.mockResolvedValue(sampleUser() as any);

      await userController.addUser(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'User created successfully' })
      );
    });

    it('should return 400 if user already exists', async () => {
      const req = createMockRequest({
        body: {
          name: 'Test',
          email: 'existing@example.com',
          phone: '1234567890',
          password: 'pass',
        },
      });
      const res = createMockResponse();

      prismaMock.user.findFirst.mockResolvedValue(sampleUser() as any);

      await userController.addUser(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  describe('updateUser', () => {
    it('should update user and return 200', async () => {
      const req = createMockRequest({
        params: { id: '1' },
        body: { name: 'Updated Name' },
      });
      const res = createMockResponse();

      prismaMock.user.findFirst
        .mockResolvedValueOnce(sampleUser() as any) // Find existing user
        .mockResolvedValueOnce(null); // Check for duplicates
      prismaMock.user.update.mockResolvedValue({
        ...sampleUser(),
        name: 'Updated Name',
      } as any);

      await userController.updateUser(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 404 if user not found', async () => {
      const req = createMockRequest({
        params: { id: '999' },
        body: { name: 'Test' },
      });
      const res = createMockResponse();

      prismaMock.user.findFirst.mockResolvedValue(null);

      await userController.updateUser(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('deleteUser', () => {
    it('should soft delete user and return 200', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue(sampleUser() as any);
      prismaMock.user.update.mockResolvedValue({
        ...sampleUser(),
        isActive: false,
      } as any);

      await userController.deleteUser(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 404 if user not found', async () => {
      const req = createMockRequest({ params: { id: '999' } });
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue(null);

      await userController.deleteUser(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('getMyProfile', () => {
    it('should return current user profile', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1);
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue({
        ...sampleUser(),
        store: sampleStore(),
      } as any);

      await userController.getMyProfile(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ user: expect.any(Object) })
      );
    });

    it('should return 401 if user not authenticated', async () => {
      const req = createMockRequest({});
      const res = createMockResponse();

      await userController.getMyProfile(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(401);
    });
  });

  describe('getAllUsers', () => {
    it('should return paginated users list', async () => {
      const req = createMockRequest({
        query: { page: '1', limit: '15' },
      });
      const res = createMockResponse();

      prismaMock.user.findMany.mockResolvedValue([sampleUser()] as any);
      prismaMock.user.count.mockResolvedValue(1);

      await userController.getAllUsers(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          users: expect.any(Array),
          total: 1,
        })
      );
    });
  });

  describe('getUserById', () => {
    it('should return user by id', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue(sampleUser() as any);

      await userController.getUserById(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 404 if user not found', async () => {
      const req = createMockRequest({ params: { id: '999' } });
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue(null);

      await userController.getUserById(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('reactivateUser', () => {
    it('should reactivate user and return 200', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue({
        ...sampleUser(),
        isActive: false,
      } as any);
      prismaMock.user.update.mockResolvedValue({
        ...sampleUser(),
        isActive: true,
      } as any);

      await userController.reactivateUser(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 404 if user not found', async () => {
      const req = createMockRequest({ params: { id: '999' } });
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue(null);

      await userController.reactivateUser(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('getAllDeactivatedUsers', () => {
    it('should return list of deactivated users', async () => {
      const req = createMockRequest({ query: {} });
      const res = createMockResponse();

      prismaMock.user.findMany.mockResolvedValue([
        { ...sampleUser(), isActive: false },
      ] as any);
      prismaMock.user.count.mockResolvedValue(1);

      await userController.getAllDeactivatedUsers(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('exportUsers', () => {
    it('should export users across active and deactivated records', async () => {
      const req = createMockRequest({
        body: {
          format: 'csv',
          role: 'ADMIN',
          search: 'test',
          storeId: 1,
        },
      });
      const res = createMockResponse();

      prismaMock.user.findMany.mockResolvedValue([
        {
          ...sampleUser(),
          isActive: true,
          store: sampleStore(),
        },
        {
          ...sampleUser({
            id: 2,
            email: 'inactive@example.com',
            isActive: false,
            name: 'Inactive User',
          }),
          store: sampleStore(),
        },
      ] as any);

      await userController.exportUsers(req as any, res as any);

      expect(prismaMock.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            role: 'ADMIN',
            storeId: 1,
            OR: [
              { name: { contains: 'test', mode: 'insensitive' } },
              { email: { contains: 'test', mode: 'insensitive' } },
              { phoneNumber: { contains: 'test', mode: 'insensitive' } },
            ],
          }),
        })
      );
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Users exported successfully',
          data: expect.objectContaining({
            contentBase64: expect.any(String),
            fileName: expect.stringContaining('users-export-'),
            totalRows: 2,
          }),
        })
      );
    });
  });
});
