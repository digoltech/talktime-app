/* eslint-disable @typescript-eslint/no-explicit-any */

// Old Phone Controller Tests
import * as oldPhoneController from '../../src/controllers/oldPhoneController';
import { prismaMock } from '../setup';
import {
  createMockRequest,
  createMockResponse,
  createAuthenticatedRequest,
  sampleUser,
  sampleCustomer,
} from '../utils/testHelpers';

// Mock notification factory
jest.mock('../../src/workers/notifications/notificationFactory', () => ({
  notify: jest.fn().mockResolvedValue(true),
}));

const sampleOldPhone = (overrides = {}) => ({
  id: 1,
  brand: 'Apple',
  model: 'iPhone 12',
  imei: '123456789012345',
  storeId: 1,
  purchasePrice: 25000,
  sellingPrice: 30000,
  purchaseStatus: 'PENDING',
  isPurchased: false,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

describe('OldPhoneController', () => {
  describe('addOldPhone', () => {
    it('should add old phone and return 201', async () => {
      const req = createAuthenticatedRequest(1, 'STAFF', 1, {
        body: {
          customerId: 1,
          brand: 'Apple',
          model: 'iPhone 12',
          imei: '123456789012345',
          condition: 'GOOD',
        },
      });
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue(sampleUser() as any);
      prismaMock.customer.findUnique.mockResolvedValue(sampleCustomer() as any);
      prismaMock.oldPhone.findFirst.mockResolvedValue(null);
      prismaMock.oldPhone.create.mockResolvedValue(sampleOldPhone() as any);

      await oldPhoneController.addOldPhone(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(201);
    });

    it('should return 401 if not authenticated', async () => {
      const req = createMockRequest({ body: {} });
      const res = createMockResponse();

      await oldPhoneController.addOldPhone(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(401);
    });
  });

  describe('assignPrice', () => {
    it('should assign price and return 200', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        params: { id: '1' },
        body: { purchasePrice: 25000, sellingPrice: 30000 },
      });
      const res = createMockResponse();

      prismaMock.oldPhone.findUnique.mockResolvedValue({
        ...sampleOldPhone(),
        addedBy: sampleUser(),
      } as any);
      prismaMock.oldPhone.update.mockResolvedValue({
        ...sampleOldPhone(),
        purchasePrice: 25000,
        sellingPrice: 30000,
      } as any);

      await oldPhoneController.assignPrice(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 404 if not found', async () => {
      const req = createMockRequest({
        params: { id: '999' },
        body: { purchasePrice: 25000 },
      });
      const res = createMockResponse();

      prismaMock.oldPhone.findUnique.mockResolvedValue(null);

      await oldPhoneController.assignPrice(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('finalizePurchase', () => {
    it('should finalize purchase and return 200', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        params: { id: '1' },
        body: { status: 'APPROVED' },
      });
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue(sampleUser() as any);
      prismaMock.oldPhone.findUnique.mockResolvedValue({
        ...sampleOldPhone(),
        purchasePrice: 25000,
        addedBy: sampleUser(),
      } as any);
      prismaMock.oldPhone.update.mockResolvedValue({
        ...sampleOldPhone(),
        isPurchased: true,
        purchaseStatus: 'APPROVED',
      } as any);

      await oldPhoneController.finalizePurchase(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('updateOldPhone', () => {
    it('should update old phone and return 200', async () => {
      const req = createMockRequest({
        params: { id: '1' },
        body: { brand: 'Samsung' },
      });
      const res = createMockResponse();

      prismaMock.oldPhone.findUnique.mockResolvedValue(sampleOldPhone() as any);
      prismaMock.oldPhone.update.mockResolvedValue({
        ...sampleOldPhone(),
        brand: 'Samsung',
      } as any);

      await oldPhoneController.updateOldPhone(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 404 if not found', async () => {
      const req = createMockRequest({
        params: { id: '999' },
        body: {},
      });
      const res = createMockResponse();

      prismaMock.oldPhone.findUnique.mockResolvedValue(null);

      await oldPhoneController.updateOldPhone(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('deleteOldPhone', () => {
    it('should delete old phone and return 200', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.oldPhone.findUnique.mockResolvedValue({
        ...sampleOldPhone(),
        sales: [],
        leads: [],
      } as any);
      prismaMock.oldPhone.delete.mockResolvedValue(sampleOldPhone() as any);

      await oldPhoneController.deleteOldPhone(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 404 if not found', async () => {
      const req = createMockRequest({ params: { id: '999' } });
      const res = createMockResponse();

      prismaMock.oldPhone.findUnique.mockResolvedValue(null);

      await oldPhoneController.deleteOldPhone(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('getAllOldPhones', () => {
    it('should return paginated old phones', async () => {
      const req = createMockRequest({
        query: { page: '1', limit: '15' },
      });
      const res = createMockResponse();

      prismaMock.oldPhone.findMany.mockResolvedValue([sampleOldPhone()] as any);
      prismaMock.oldPhone.count.mockResolvedValue(1);

      await oldPhoneController.getAllOldPhones(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('getOldPhoneById', () => {
    it('should return old phone by id', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.oldPhone.findUnique.mockResolvedValue(sampleOldPhone() as any);

      await oldPhoneController.getOldPhoneById(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 404 if not found', async () => {
      const req = createMockRequest({ params: { id: '999' } });
      const res = createMockResponse();

      prismaMock.oldPhone.findUnique.mockResolvedValue(null);

      await oldPhoneController.getOldPhoneById(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });
});
