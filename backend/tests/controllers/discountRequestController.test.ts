/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, jest, expect } from '@jest/globals';

import * as discountRequestController from '../../src/controllers/discountRequestController';
import { prismaMock } from '../setup';
import {
  createMockRequest,
  createMockResponse,
  createAuthenticatedRequest,
  sampleUser,
} from '../utils/testHelpers';

// Mock notification factory
jest.mock('../../src/workers/notifications/notificationFactory', () => ({
  notify: jest.fn().mockResolvedValue(true),
}));

const sampleDiscountRequest = (overrides = {}) => ({
  id: 1,
  inventoryId: 1,
  inventoryType: 'NEW_PHONE',
  requestedDiscount: 500,
  requestedById: 1,
  storeId: 1,
  status: 'PENDING',
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

describe('DiscountRequestController', () => {
  describe('addDiscountRequest', () => {
    it('should create discount request and return 201', async () => {
      const req = createAuthenticatedRequest(1, 'STAFF', 1, {
        body: {
          inventoryId: 1,
          inventoryType: 'NEW_PHONE',
          requestedDiscount: 500,
          reason: 'Customer request',
        },
      });
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue(sampleUser() as any);
      prismaMock.discountRequest.findFirst.mockResolvedValue(null);
      prismaMock.newPhone.findUnique.mockResolvedValue({
        id: 1,
        brand: 'Apple',
      } as any);
      prismaMock.discountRequest.create.mockResolvedValue(
        sampleDiscountRequest() as any
      );

      await discountRequestController.addDiscountRequest(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(201);
    });

    it('should return 401 if not authenticated', async () => {
      const req = createMockRequest({ body: {} });
      const res = createMockResponse();

      await discountRequestController.addDiscountRequest(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(401);
    });
  });

  describe('updateDiscountRequest', () => {
    it('should update discount request and return 200', async () => {
      const req = createMockRequest({
        params: { id: '1' },
        body: { requestedDiscount: 600 },
      });
      const res = createMockResponse();

      prismaMock.discountRequest.findUnique.mockResolvedValue(
        sampleDiscountRequest() as any
      );
      prismaMock.discountRequest.update.mockResolvedValue({
        ...sampleDiscountRequest(),
        requestedDiscount: 600,
      } as any);

      await discountRequestController.updateDiscountRequest(
        req as any,
        res as any
      );

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 404 if not found', async () => {
      const req = createMockRequest({
        params: { id: '999' },
        body: { requestedDiscount: 600 },
      });
      const res = createMockResponse();

      prismaMock.discountRequest.findUnique.mockResolvedValue(null);

      await discountRequestController.updateDiscountRequest(
        req as any,
        res as any
      );

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('reviewDiscountRequest', () => {
    it('should approve discount request', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        params: { id: '1' },
        body: { status: 'APPROVED', approvedDiscount: 400 },
      });
      const res = createMockResponse();

      prismaMock.discountRequest.findUnique.mockResolvedValue({
        ...sampleDiscountRequest(),
        requestedBy: sampleUser(),
      } as any);
      prismaMock.discountRequest.update.mockResolvedValue({
        ...sampleDiscountRequest(),
        status: 'APPROVED',
      } as any);

      await discountRequestController.reviewDiscountRequest(
        req as any,
        res as any
      );

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('deleteDiscountRequest', () => {
    it('should delete discount request and return 200', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.discountRequest.delete.mockResolvedValue(
        sampleDiscountRequest() as any
      );

      await discountRequestController.deleteDiscountRequest(
        req as any,
        res as any
      );

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('getAllDiscountRequests', () => {
    it('should return paginated discount requests', async () => {
      const req = createMockRequest({
        query: { page: '1', limit: '15' },
      });
      const res = createMockResponse();

      prismaMock.discountRequest.findMany.mockResolvedValue([
        sampleDiscountRequest(),
      ] as any);
      prismaMock.discountRequest.count.mockResolvedValue(1);

      await discountRequestController.getAllDiscountRequests(
        req as any,
        res as any
      );

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('getDiscountRequestById', () => {
    it('should return discount request by id', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.discountRequest.findUnique.mockResolvedValue(
        sampleDiscountRequest() as any
      );

      await discountRequestController.getDiscountRequestById(
        req as any,
        res as any
      );

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 404 if not found', async () => {
      const req = createMockRequest({ params: { id: '999' } });
      const res = createMockResponse();

      prismaMock.discountRequest.findUnique.mockResolvedValue(null);

      await discountRequestController.getDiscountRequestById(
        req as any,
        res as any
      );

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });
});
