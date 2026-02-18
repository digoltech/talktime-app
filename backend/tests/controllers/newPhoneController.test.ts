/* eslint-disable @typescript-eslint/no-explicit-any */

// New Phone Controller Tests
import * as newPhoneController from '../../src/controllers/newPhoneController';
import { prismaMock } from '../setup';
import {
  createMockRequest,
  createMockResponse,
  createAuthenticatedRequest,
  sampleUser,
  sampleStore,
} from '../utils/testHelpers';

const sampleNewPhone = (overrides = {}) => ({
  id: 1,
  brand: 'Apple',
  model: 'iPhone 15',
  storeId: 1,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

const sampleVariant = (overrides = {}) => ({
  id: 1,
  newPhoneId: 1,
  color: 'Black',
  storage: '128GB',
  ram: '6GB',
  quantity: 10,
  purchasePrice: 80000,
  sellingPrice: 90000,
  ...overrides,
});

describe('NewPhoneController', () => {
  describe('addNewPhone', () => {
    it('should create new phone and return 201', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        body: {
          brand: 'Apple',
          model: 'iPhone 15',
          variants: [
            { color: 'Black', storage: '128GB', ram: '6GB', quantity: 10 },
          ],
        },
      });
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue(sampleUser() as any);
      prismaMock.newPhone.findFirst.mockResolvedValue(null);
      prismaMock.newPhone.create.mockResolvedValue({
        ...sampleNewPhone(),
        variants: [sampleVariant()],
      } as any);

      await newPhoneController.addNewPhone(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(201);
    });

    it('should return 401 if not authenticated', async () => {
      const req = createMockRequest({ body: {} });
      const res = createMockResponse();

      await newPhoneController.addNewPhone(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(401);
    });
  });

  describe('updateNewPhone', () => {
    it('should update phone and return 200', async () => {
      const req = createMockRequest({
        params: { id: '1' },
        body: { brand: 'Samsung' },
      });
      const res = createMockResponse();

      prismaMock.newPhone.findUnique.mockResolvedValue({
        ...sampleNewPhone(),
        variants: [sampleVariant()],
      } as any);
      prismaMock.newPhone.update.mockResolvedValue({
        ...sampleNewPhone(),
        brand: 'Samsung',
      } as any);

      await newPhoneController.updateNewPhone(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 404 if not found', async () => {
      const req = createMockRequest({
        params: { id: '999' },
        body: {},
      });
      const res = createMockResponse();

      prismaMock.newPhone.findUnique.mockResolvedValue(null);

      await newPhoneController.updateNewPhone(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('deleteNewPhone', () => {
    it('should delete phone and return 200', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.newPhone.findUnique.mockResolvedValue({
        ...sampleNewPhone(),
        sales: [],
        leads: [],
        discountRequests: [],
      } as any);
      prismaMock.newPhone.delete.mockResolvedValue(sampleNewPhone() as any);

      await newPhoneController.deleteNewPhone(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 404 if not found', async () => {
      const req = createMockRequest({ params: { id: '999' } });
      const res = createMockResponse();

      prismaMock.newPhone.findUnique.mockResolvedValue(null);

      await newPhoneController.deleteNewPhone(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('getAllNewPhone', () => {
    it('should return paginated phones', async () => {
      const req = createMockRequest({
        query: { page: '1', limit: '15' },
      });
      const res = createMockResponse();

      prismaMock.newPhone.findMany.mockResolvedValue([sampleNewPhone()] as any);
      prismaMock.newPhone.count.mockResolvedValue(1);

      await newPhoneController.getAllNewPhone(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('getNewPhoneById', () => {
    it('should return phone by id', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.newPhone.findUnique.mockResolvedValue({
        ...sampleNewPhone(),
        variants: [sampleVariant()],
        store: sampleStore(),
      } as any);

      await newPhoneController.getNewPhoneById(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 404 if not found', async () => {
      const req = createMockRequest({ params: { id: '999' } });
      const res = createMockResponse();

      prismaMock.newPhone.findUnique.mockResolvedValue(null);

      await newPhoneController.getNewPhoneById(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('getLowStockAlerts', () => {
    it('should return low stock phones', async () => {
      const req = createMockRequest({ query: {} });
      const res = createMockResponse();

      prismaMock.phoneVariant.findMany.mockResolvedValue([
        { ...sampleVariant(), quantity: 2 },
      ] as any);

      await newPhoneController.getLowStockAlerts(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('getBrandCount', () => {
    it('should return brand counts', async () => {
      const req = createMockRequest({ query: {} });
      const res = createMockResponse();

      prismaMock.newPhone.groupBy.mockResolvedValue([
        { brand: 'Apple', _count: { id: 5 } },
        { brand: 'Samsung', _count: { id: 3 } },
      ] as any);

      await newPhoneController.getBrandCount(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });
});
