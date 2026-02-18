/* eslint-disable @typescript-eslint/no-explicit-any */

// Sales Analytic Controller Tests
import * as salesAnalyticController from '../../src/controllers/salesAnalyticController';
import { prismaMock } from '../setup';
import {
  createMockRequest,
  createMockResponse,
} from '../utils/testHelpers';

describe('SalesAnalyticController', () => {
  describe('getTotalSales', () => {
    it('should return total sales stats', async () => {
      const req = createMockRequest({
        query: { startDate: '2024-01-01', endDate: '2024-12-31' },
      });
      const res = createMockResponse();

      prismaMock.sale.aggregate.mockResolvedValue({
        _sum: { totalPrice: 500000, quantity: 100 },
        _count: { id: 50 },
      } as any);

      await salesAnalyticController.getTotalSales(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('getSalesTrends', () => {
    it('should return sales trends', async () => {
      const req = createMockRequest({
        query: { period: 'monthly' },
      });
      const res = createMockResponse();

      prismaMock.sale.findMany.mockResolvedValue([
        { id: 1, totalPrice: 50000, createdAt: new Date() },
      ] as any);

      await salesAnalyticController.getSalesTrends(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('getSalesByMonth', () => {
    it('should return sales by month', async () => {
      const req = createMockRequest({
        query: { year: '2024' },
      });
      const res = createMockResponse();

      prismaMock.sale.findMany.mockResolvedValue([
        { id: 1, totalPrice: 50000, createdAt: new Date('2024-06-15') },
      ] as any);

      await salesAnalyticController.getSalesByMonth(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('getSalesByStore', () => {
    it('should return sales by store', async () => {
      const req = createMockRequest({ query: {} });
      const res = createMockResponse();

      prismaMock.sale.groupBy.mockResolvedValue([
        { storeId: 1, _sum: { totalPrice: 100000 }, _count: { id: 20 } },
      ] as any);
      prismaMock.store.findMany.mockResolvedValue([
        { id: 1, name: 'Store 1' },
      ] as any);

      await salesAnalyticController.getSalesByStore(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('getSalesByBrand', () => {
    it('should return sales by brand', async () => {
      const req = createMockRequest({
        query: { brand: 'Apple' },
      });
      const res = createMockResponse();

      prismaMock.sale.findMany.mockResolvedValue([
        { id: 1, totalPrice: 90000, inventoryType: 'NEW_PHONE' },
      ] as any);

      await salesAnalyticController.getSalesByBrand(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('getSalesByEmployee', () => {
    it('should return sales by employee', async () => {
      const req = createMockRequest({ query: {} });
      const res = createMockResponse();

      prismaMock.sale.groupBy.mockResolvedValue([
        { soldById: 1, _sum: { totalPrice: 200000 }, _count: { id: 30 } },
      ] as any);
      prismaMock.user.findMany.mockResolvedValue([
        { id: 1, name: 'John Doe' },
      ] as any);

      await salesAnalyticController.getSalesByEmployee(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('getSalesSummary', () => {
    it('should return sales summary', async () => {
      const req = createMockRequest({ query: {} });
      const res = createMockResponse();

      prismaMock.sale.aggregate.mockResolvedValue({
        _sum: { totalPrice: 1000000, quantity: 200 },
        _count: { id: 100 },
      } as any);
      prismaMock.sale.findMany.mockResolvedValue([
        { inventoryType: 'NEW_PHONE', totalPrice: 600000 },
        { inventoryType: 'OLD_PHONE', totalPrice: 400000 },
      ] as any);

      await salesAnalyticController.getSalesSummary(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('getSalesByDate', () => {
    it('should return sales by date', async () => {
      const req = createMockRequest({
        query: { date: '2024-06-15' },
      });
      const res = createMockResponse();

      prismaMock.sale.findMany.mockResolvedValue([
        { id: 1, totalPrice: 50000 },
      ] as any);
      prismaMock.sale.aggregate.mockResolvedValue({
        _sum: { totalPrice: 50000 },
        _count: { id: 1 },
      } as any);

      await salesAnalyticController.getSalesByDate(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });
});
