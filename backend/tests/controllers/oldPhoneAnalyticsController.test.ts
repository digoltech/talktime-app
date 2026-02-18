/* eslint-disable @typescript-eslint/no-explicit-any */

// Old Phone Analytics Controller Tests
import { describe, it, expect } from '@jest/globals';

import * as oldPhoneAnalyticsController from '../../src/controllers/oldPhoneAnalyticsController';
import { prismaMock } from '../setup';
import {
  createMockRequest,
  createMockResponse,
} from '../utils/testHelpers';

describe('OldPhoneAnalyticsController', () => {
  describe('getTotalPurchasesByDate', () => {
    it('should return purchases by date', async () => {
      const req = createMockRequest({
        query: { date: '2024-06-15' },
      });
      const res = createMockResponse();

      prismaMock.oldPhone.count.mockResolvedValue(5);

      await oldPhoneAnalyticsController.getTotalPurchasesByDate(
        req as any,
        res as any
      );

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return purchases grouped by date for last 30 days', async () => {
      const req = createMockRequest({ query: {} });
      const res = createMockResponse();

      prismaMock.oldPhone.groupBy.mockResolvedValue([
        { purchasedAt: new Date('2024-06-15'), _count: { id: 3 } },
        { purchasedAt: new Date('2024-06-14'), _count: { id: 5 } },
      ] as any);

      await oldPhoneAnalyticsController.getTotalPurchasesByDate(
        req as any,
        res as any
      );

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('getTotalPurchasesByDateRange', () => {
    it('should return purchases in date range', async () => {
      const req = createMockRequest({
        query: { startDate: '2024-01-01', endDate: '2024-06-30' },
      });
      const res = createMockResponse();

      prismaMock.oldPhone.groupBy.mockResolvedValue([
        { purchasedAt: new Date('2024-03-15'), _count: { id: 10 } },
      ] as any);

      await oldPhoneAnalyticsController.getTotalPurchasesByDateRange(
        req as any,
        res as any
      );

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 400 if dates missing', async () => {
      const req = createMockRequest({ query: {} });
      const res = createMockResponse();

      await oldPhoneAnalyticsController.getTotalPurchasesByDateRange(
        req as any,
        res as any
      );

      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  describe('getPurchaseStatusCounts', () => {
    it('should return purchase status counts', async () => {
      const req = createMockRequest({ query: {} });
      const res = createMockResponse();

      prismaMock.oldPhone.count
        .mockResolvedValueOnce(20) // approved
        .mockResolvedValueOnce(5) // pending
        .mockResolvedValueOnce(2); // rejected

      await oldPhoneAnalyticsController.getPurchaseStatusCounts(
        req as any,
        res as any
      );

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            approved: 20,
            pending: 5,
            rejected: 2,
          }),
        })
      );
    });

    it('should filter by storeId', async () => {
      const req = createMockRequest({
        query: { storeId: '1' },
      });
      const res = createMockResponse();

      prismaMock.oldPhone.count
        .mockResolvedValueOnce(10)
        .mockResolvedValueOnce(2)
        .mockResolvedValueOnce(1);

      await oldPhoneAnalyticsController.getPurchaseStatusCounts(
        req as any,
        res as any
      );

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('getPurchaseByStore', () => {
    it('should return purchases by store', async () => {
      const req = createMockRequest({
        query: { storeId: '1' },
      });
      const res = createMockResponse();

      prismaMock.oldPhone.count
        .mockResolvedValueOnce(15)
        .mockResolvedValueOnce(3)
        .mockResolvedValueOnce(1);
      prismaMock.store.findUnique.mockResolvedValue({
        id: 1,
        name: 'Test Store',
      } as any);

      await oldPhoneAnalyticsController.getPurchaseByStore(
        req as any,
        res as any
      );

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            storeName: 'Test Store',
          }),
        })
      );
    });

    it('should return all stores data when no storeId', async () => {
      const req = createMockRequest({ query: {} });
      const res = createMockResponse();

      prismaMock.oldPhone.count
        .mockResolvedValueOnce(50)
        .mockResolvedValueOnce(10)
        .mockResolvedValueOnce(5);

      await oldPhoneAnalyticsController.getPurchaseByStore(
        req as any,
        res as any
      );

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            storeName: 'All Stores',
          }),
        })
      );
    });
  });
});
