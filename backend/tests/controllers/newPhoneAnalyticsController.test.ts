/* eslint-disable @typescript-eslint/no-explicit-any */

// New Phone Analytics Controller Tests
import { describe, it, expect } from '@jest/globals';

import * as newPhoneAnalyticsController from '../../src/controllers/newPhoneAnalyticsController';
import { prismaMock } from '../setup';
import { createMockRequest, createMockResponse } from '../utils/testHelpers';

describe('NewPhoneAnalyticsController', () => {
  describe('getSalesByDate', () => {
    it('should return sales by date', async () => {
      const req = createMockRequest({
        query: { date: '2024-06-15' },
      });
      const res = createMockResponse();

      prismaMock.sale.count.mockResolvedValue(5);
      prismaMock.sale.aggregate.mockResolvedValue({
        _sum: { totalPrice: 250000 },
      } as any);

      await newPhoneAnalyticsController.getSalesByDate(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return sales grouped by date for last 30 days', async () => {
      const req = createMockRequest({ query: {} });
      const res = createMockResponse();

      prismaMock.sale.groupBy.mockResolvedValue([
        { createdAt: new Date('2024-06-15'), _count: { id: 3 }, _sum: { totalPrice: 150000 } },
        { createdAt: new Date('2024-06-14'), _count: { id: 5 }, _sum: { totalPrice: 200000 } },
      ] as any);

      await newPhoneAnalyticsController.getSalesByDate(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should filter by storeId', async () => {
      const req = createMockRequest({
        query: { storeId: '1', date: '2024-06-15' },
      });
      const res = createMockResponse();

      prismaMock.sale.count.mockResolvedValue(3);
      prismaMock.sale.aggregate.mockResolvedValue({
        _sum: { totalPrice: 100000 },
      } as any);

      await newPhoneAnalyticsController.getSalesByDate(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('getSalesByDateRange', () => {
    it('should return sales in date range', async () => {
      const req = createMockRequest({
        query: { startDate: '2024-01-01', endDate: '2024-06-30' },
      });
      const res = createMockResponse();

      prismaMock.sale.groupBy.mockResolvedValue([
        { createdAt: new Date('2024-03-15'), _count: { id: 10 }, _sum: { totalPrice: 500000 } },
      ] as any);

      await newPhoneAnalyticsController.getSalesByDateRange(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 400 if dates missing', async () => {
      const req = createMockRequest({ query: {} });
      const res = createMockResponse();

      await newPhoneAnalyticsController.getSalesByDateRange(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  describe('getSalesStatusCounts', () => {
    it('should return sales status counts', async () => {
      const req = createMockRequest({ query: {} });
      const res = createMockResponse();

      prismaMock.sale.count
        .mockResolvedValueOnce(20) // completed
        .mockResolvedValueOnce(5) // pending
        .mockResolvedValueOnce(2); // cancelled
      prismaMock.sale.aggregate.mockResolvedValue({
        _sum: { totalPrice: 1000000 },
      } as any);

      await newPhoneAnalyticsController.getSalesStatusCounts(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            completed: 20,
            pending: 5,
            cancelled: 2,
          }),
        })
      );
    });

    it('should filter by storeId', async () => {
      const req = createMockRequest({
        query: { storeId: '1' },
      });
      const res = createMockResponse();

      prismaMock.sale.count
        .mockResolvedValueOnce(10)
        .mockResolvedValueOnce(2)
        .mockResolvedValueOnce(1);
      prismaMock.sale.aggregate.mockResolvedValue({
        _sum: { totalPrice: 500000 },
      } as any);

      await newPhoneAnalyticsController.getSalesStatusCounts(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('getSalesByStore', () => {
    it('should return sales by store', async () => {
      const req = createMockRequest({
        query: { storeId: '1' },
      });
      const res = createMockResponse();

      prismaMock.sale.count
        .mockResolvedValueOnce(15)
        .mockResolvedValueOnce(3)
        .mockResolvedValueOnce(1);
      prismaMock.sale.aggregate.mockResolvedValue({
        _sum: { totalPrice: 750000 },
      } as any);
      prismaMock.store.findUnique.mockResolvedValue({
        id: 1,
        name: 'Test Store',
      } as any);

      await newPhoneAnalyticsController.getSalesByStore(req as any, res as any);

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

      prismaMock.sale.count
        .mockResolvedValueOnce(50)
        .mockResolvedValueOnce(10)
        .mockResolvedValueOnce(5);
      prismaMock.sale.aggregate.mockResolvedValue({
        _sum: { totalPrice: 2500000 },
      } as any);

      await newPhoneAnalyticsController.getSalesByStore(req as any, res as any);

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
