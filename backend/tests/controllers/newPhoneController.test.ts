/* eslint-disable @typescript-eslint/no-explicit-any */

// New Phone Controller Tests
import { jest } from '@jest/globals';

import * as newPhoneController from '../../src/controllers/newPhoneController';
import { prismaMock } from '../setup';
import {
  createMockRequest,
  createMockResponse,
  createAuthenticatedRequest,
  sampleUser,
  sampleStore,
} from '../utils/testHelpers';

jest.mock('../../src/services/adminTaskService.ts', () => ({
  createAdminTask: (jest.fn() as any).mockResolvedValue(undefined),
}));

jest.mock('../../src/services/auditService.ts', () => ({
  logActivity: (jest.fn() as any).mockResolvedValue(undefined),
}));

jest.mock('../../src/workers/notifications/notificationFactory.ts', () => ({
  notify: (jest.fn() as any).mockResolvedValue(undefined),
}));

const sampleNewPhone = (overrides = {}) => ({
  id: 1,
  brand: 'Apple',
  baseColor: 'Black',
  basePhoto: null,
  basePrice: 90000,
  baseRam: '6GB',
  baseStorage: '128GB',
  baseVariantId: 1,
  discountId: null,
  totalStock: 10,
  availability: true,
  phoneLink: null,
  model: 'iPhone 15',
  storeId: 1,
  spec: null,
  variants: [],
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
  stock: 10,
  stockThreshold: 2,
  price: 90000,
  isBase: true,
  isActive: true,
  discountId: null,
  ...overrides,
});

describe('NewPhoneController', () => {
  describe('addNewPhone', () => {
    it('should create new phone and return 201', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        body: {
          baseColor: 'Black',
          basePrice: 90000,
          baseRam: '6GB',
          baseStorage: '128GB',
          brand: 'Apple',
          model: 'iPhone 15',
          storeId: 1,
          variants: [
            { color: 'Black', storage: '128GB', ram: '6GB', price: 90000, stock: 10, isBase: true },
          ],
        },
      });
      const res = createMockResponse();

      prismaMock.store.findUnique.mockResolvedValue(sampleStore() as any);
      prismaMock.user.findUnique.mockResolvedValue(sampleUser() as any);
      prismaMock.user.findMany.mockResolvedValue([{ id: 1 }] as any);
      prismaMock.newPhone.create.mockResolvedValue({
        ...sampleNewPhone(),
        store: sampleStore(),
        addedBy: sampleUser(),
        variants: [sampleVariant()],
      } as any);
      prismaMock.newPhone.update.mockResolvedValue(sampleNewPhone() as any);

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
        addedBy: sampleUser(),
        store: sampleStore(),
        variants: [sampleVariant()],
      } as any);
      prismaMock.$transaction.mockImplementation((fn: any) => fn(prismaMock));
      prismaMock.newPhone.update.mockResolvedValue({
        ...sampleNewPhone(),
        brand: 'Samsung',
      } as any);
      prismaMock.newPhone.findUniqueOrThrow.mockResolvedValue({
        ...sampleNewPhone(),
        brand: 'Samsung',
        addedBy: sampleUser(),
        store: sampleStore(),
        variants: [sampleVariant()],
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

    it('should allow omitting discountId on update', async () => {
      const req = createMockRequest({
        params: { id: '1' },
        body: { model: 'iPhone 15 Pro' },
      });
      const res = createMockResponse();

      prismaMock.newPhone.findUnique.mockResolvedValue({
        ...sampleNewPhone(),
        variants: [sampleVariant()],
      } as any);
      prismaMock.$transaction.mockImplementation((fn: any) => fn(prismaMock));
      prismaMock.newPhone.update.mockResolvedValue(
        sampleNewPhone({ model: 'iPhone 15 Pro' }) as any
      );
      prismaMock.newPhone.findUniqueOrThrow.mockResolvedValue(
        sampleNewPhone({ model: 'iPhone 15 Pro', variants: [sampleVariant()] }) as any
      );

      await newPhoneController.updateNewPhone(req as any, res as any);

      expect(prismaMock.discount.findUnique).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should create a new variant when id is absent', async () => {
      const req = createMockRequest({
        params: { id: '1' },
        body: {
          variants: [
            {
              color: 'Blue',
              ram: '8GB',
              storage: '256GB',
              price: 99999,
              stock: 5,
              stockThreshold: 1,
              isBase: false,
              isActive: true,
            },
          ],
        },
      });
      const res = createMockResponse();

      prismaMock.newPhone.findUnique.mockResolvedValue({
        ...sampleNewPhone(),
        variants: [sampleVariant()],
      } as any);
      prismaMock.$transaction.mockImplementation((fn: any) => fn(prismaMock));
      prismaMock.newPhone.update.mockResolvedValue(sampleNewPhone() as any);
      prismaMock.phoneVariant.create.mockResolvedValue(
        sampleVariant({ id: 2, isBase: false, color: 'Blue' }) as any
      );
      prismaMock.phoneVariant.findMany.mockResolvedValue([
        sampleVariant(),
        sampleVariant({ id: 2, isBase: false, color: 'Blue', stock: 5 }),
      ] as any);
      prismaMock.newPhone.findUniqueOrThrow.mockResolvedValue(
        sampleNewPhone({
          totalStock: 15,
          variants: [
            sampleVariant(),
            sampleVariant({ id: 2, isBase: false, color: 'Blue', stock: 5 }),
          ],
        }) as any
      );

      await newPhoneController.updateNewPhone(req as any, res as any);

      expect(prismaMock.phoneVariant.create).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should configure generous transaction options and update variants concurrently', async () => {
      const req = createMockRequest({
        params: { id: '1' },
        body: {
          variants: [
            { id: 1, price: 89000, stock: 8 },
            {
              color: 'Silver',
              ram: '8GB',
              storage: '256GB',
              price: 99000,
              stock: 4,
              stockThreshold: 1,
              isBase: false,
            },
          ],
        },
      });
      const res = createMockResponse();

      prismaMock.newPhone.findUnique.mockResolvedValue({
        ...sampleNewPhone(),
        variants: [sampleVariant()],
      } as any);
      prismaMock.phoneVariant.findMany
        .mockResolvedValueOnce([{ id: 1 }] as any)
        .mockResolvedValueOnce([
          sampleVariant({ stock: 8, price: 89000 }),
          sampleVariant({ id: 2, isBase: false, color: 'Silver', stock: 4, price: 99000 }),
        ] as any);
      prismaMock.$transaction.mockImplementation((fn: any) => fn(prismaMock));
      prismaMock.newPhone.update.mockResolvedValue(sampleNewPhone() as any);
      prismaMock.phoneVariant.update.mockResolvedValue(sampleVariant({ stock: 8 }) as any);
      prismaMock.phoneVariant.create.mockResolvedValue(
        sampleVariant({ id: 2, isBase: false, color: 'Silver', stock: 4 }) as any
      );
      prismaMock.newPhone.findUniqueOrThrow.mockResolvedValue(
        sampleNewPhone({ totalStock: 12 }) as any
      );

      await newPhoneController.updateNewPhone(req as any, res as any);

      expect(prismaMock.$transaction).toHaveBeenCalledWith(
        expect.any(Function),
        expect.objectContaining({ maxWait: 10000, timeout: 20000 })
      );
      expect(prismaMock.phoneVariant.update).toHaveBeenCalledTimes(1);
      expect(prismaMock.phoneVariant.create).toHaveBeenCalledTimes(1);
      expect(res.status).toHaveBeenCalledWith(200);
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
