/* eslint-disable @typescript-eslint/no-explicit-any */

// Other Inventory Analytics Controller Tests
import { describe, it, expect } from '@jest/globals';

import * as otherInventoryAnalyticsController from '../../src/controllers/otherInventoryAnalyticsController';
import { prismaMock } from '../setup';
import { createMockRequest, createMockResponse } from '../utils/testHelpers';

describe('OtherInventoryAnalyticsController', () => {
  describe('getSalesByDate', () => {
    it('should return sales by date', async () => {
      const req = createMockRequest({
        query: { date: '2024-06-15' },
      });
      const res = createMockResponse();

      prismaMock.sale.count.mockResolvedValue(8);
      prismaMock.sale.aggregate.mockResolvedValue({
        _sum: { totalPrice: 40000 },
      } as any);

      await otherInventoryAnalyticsController.getSalesByDate(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return sales grouped by date for last 30 days', async () => {
      const req = createMockRequest({ query: {} });
      const res = createMockResponse();

      prismaMock.sale.groupBy.mockResolvedValue([
        { createdAt: new Date('2024-06-15'), _count: { id: 4 }, _sum: { totalPrice: 20000 } },
        { createdAt: new Date('2024-06-14'), _count: { id: 6 }, _sum: { totalPrice: 30000 } },
      ] as any);

      await otherInventoryAnalyticsController.getSalesByDate(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should filter by storeId and type', async () => {
      const req = createMockRequest({
        query: { storeId: '1', type: 'ACCESSORY', date: '2024-06-15' },
      });
      const res = createMockResponse();

      prismaMock.sale.count.mockResolvedValue(5);
      prismaMock.sale.aggregate.mockResolvedValue({
        _sum: { totalPrice: 15000 },
      } as any);

      await otherInventoryAnalyticsController.getSalesByDate(req as any, res as any);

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
        { createdAt: new Date('2024-03-15'), _count: { id: 15 }, _sum: { totalPrice: 75000 } },
      ] as any);

      await otherInventoryAnalyticsController.getSalesByDateRange(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 400 if dates missing', async () => {
      const req = createMockRequest({ query: {} });
      const res = createMockResponse();

      await otherInventoryAnalyticsController.getSalesByDateRange(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should filter by type', async () => {
      const req = createMockRequest({
        query: { startDate: '2024-01-01', endDate: '2024-06-30', type: 'CHARGER' },
      });
      const res = createMockResponse();

      prismaMock.sale.groupBy.mockResolvedValue([
        { createdAt: new Date('2024-03-15'), _count: { id: 8 }, _sum: { totalPrice: 24000 } },
      ] as any);

      await otherInventoryAnalyticsController.getSalesByDateRange(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('getSalesStatusCounts', () => {
    it('should return sales status counts', async () => {
      const req = createMockRequest({ query: {} });
      const res = createMockResponse();

      prismaMock.sale.count
        .mockResolvedValueOnce(30) // completed
        .mockResolvedValueOnce(8) // pending
        .mockResolvedValueOnce(2); // cancelled
      prismaMock.sale.aggregate.mockResolvedValue({
        _sum: { totalPrice: 150000 },
      } as any);

      await otherInventoryAnalyticsController.getSalesStatusCounts(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            completed: 30,
            pending: 8,
            cancelled: 2,
          }),
        })
      );
    });

    it('should filter by storeId and type', async () => {
      const req = createMockRequest({
        query: { storeId: '1', type: 'ACCESSORY' },
      });
      const res = createMockResponse();

      prismaMock.sale.count
        .mockResolvedValueOnce(10)
        .mockResolvedValueOnce(3)
        .mockResolvedValueOnce(1);
      prismaMock.sale.aggregate.mockResolvedValue({
        _sum: { totalPrice: 50000 },
      } as any);

      await otherInventoryAnalyticsController.getSalesStatusCounts(req as any, res as any);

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
        .mockResolvedValueOnce(20)
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(2);
      prismaMock.sale.aggregate.mockResolvedValue({
        _sum: { totalPrice: 100000 },
      } as any);
      prismaMock.store.findUnique.mockResolvedValue({
        id: 1,
        name: 'Test Store',
      } as any);

      await otherInventoryAnalyticsController.getSalesByStore(req as any, res as any);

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
        .mockResolvedValueOnce(60)
        .mockResolvedValueOnce(15)
        .mockResolvedValueOnce(5);
      prismaMock.sale.aggregate.mockResolvedValue({
        _sum: { totalPrice: 300000 },
      } as any);

      await otherInventoryAnalyticsController.getSalesByStore(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            storeName: 'All Stores',
          }),
        })
      );
    });

    it('should filter by type', async () => {
      const req = createMockRequest({
        query: { type: 'EARPHONES' },
      });
      const res = createMockResponse();

      prismaMock.sale.count
        .mockResolvedValueOnce(25)
        .mockResolvedValueOnce(6)
        .mockResolvedValueOnce(2);
      prismaMock.sale.aggregate.mockResolvedValue({
        _sum: { totalPrice: 125000 },
      } as any);

      await otherInventoryAnalyticsController.getSalesByStore(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });
});
