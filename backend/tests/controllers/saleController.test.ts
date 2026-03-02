/* eslint-disable @typescript-eslint/no-explicit-any */

// Sale Controller Tests
import { describe, expect, it, jest } from '@jest/globals';

import * as saleController from '../../src/controllers/saleController';
import { prismaMock } from '../setup';
import {
  createMockRequest,
  createMockResponse,
  createAuthenticatedRequest,
  sampleUser,
  sampleCustomer,
} from '../utils/testHelpers';

// Mock CRM event service
jest.mock('../../src/services/crm/crmEventService.ts', () => ({
  handleCRMEvent: (jest.fn() as any).mockResolvedValue(true),
  CRMEvent: {
    SALE_CREATED: 'SALE_CREATED',
    SALE_UPDATED: 'SALE_UPDATED',
  },
}));

const sampleSale = (overrides = {}) => ({
  id: 1,
  customerId: 1,
  storeId: 1,
  soldById: 1,
  totalPrice: 50000,
  paymentMethod: 'CASH',
  quantity: 1,
  inventoryType: 'NEW_PHONE',
  inventoryId: 1,
  status: 'COMPLETED',
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

describe('SaleController', () => {
  describe('createOldPhoneSale', () => {
    it('should create sale and return 201', async () => {
      const req = createAuthenticatedRequest(1, 'STAFF', 1, {
        body: {
          customerId: 1,
          inventoryType: 'OLD_PHONE',
          inventoryId: 1,
          totalPrice: 20000,
          paymentMethod: 'CASH',
          quantity: 1,
        },
      });
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue(sampleUser() as any);
      prismaMock.customer.findUnique.mockResolvedValue(sampleCustomer() as any);
      prismaMock.oldPhone.findUnique.mockResolvedValue({
        id: 1,
        brand: 'Apple',
        model: 'iPhone 12',
        sellingPrice: 20000,
      } as any);
      prismaMock.sale.create.mockResolvedValue(sampleSale() as any);
      prismaMock.oldPhone.update.mockResolvedValue({} as any);

      await saleController.createOldPhoneSale(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(201);
    });

    it('should return 401 if not authenticated', async () => {
      const req = createMockRequest({ body: {} });
      const res = createMockResponse();

      await saleController.createOldPhoneSale(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('should reject non-old-phone inventory types on the old phone endpoint', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        body: {
          customerId: 1,
          inventoryType: 'NEW_PHONE',
          inventoryId: 1,
          paymentMethod: 'CASH',
          quantity: 1,
          unitSalePrice: 20000,
        },
      });
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue(sampleUser() as any);
      prismaMock.customer.findUnique.mockResolvedValue(sampleCustomer() as any);

      await saleController.createOldPhoneSale(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Only OLD_PHONE sales are supported by this endpoint',
        })
      );
    });
  });

  describe('updateSale', () => {
    it('should update sale and return 200', async () => {
      const req = createMockRequest({
        params: { id: '1' },
        body: { totalPrice: 55000 },
      });
      const res = createMockResponse();

      prismaMock.sale.findUnique.mockResolvedValue({
        ...sampleSale(),
        customer: sampleCustomer(),
      } as any);
      prismaMock.sale.update.mockResolvedValue({
        ...sampleSale(),
        totalPrice: 55000,
      } as any);

      await saleController.updateSale(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 404 if sale not found', async () => {
      const req = createMockRequest({
        params: { id: '999' },
        body: { totalPrice: 55000 },
      });
      const res = createMockResponse();

      prismaMock.sale.findUnique.mockResolvedValue(null);

      await saleController.updateSale(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should apply an approved discount request when updating a new phone sale', async () => {
      const req = createMockRequest({
        params: { id: '1' },
        body: { discountId: 77 },
      });
      const res = createMockResponse();

      prismaMock.sale.findUnique.mockResolvedValue({
        ...sampleSale(),
        discount: null,
        discountId: null,
        phoneVariantId: null,
      } as any);
      prismaMock.newPhone.findUnique.mockResolvedValue({
        id: 1,
        basePrice: 50000,
        totalStock: 10,
        isActive: true,
        availability: true,
      } as any);
      prismaMock.discount.findUnique.mockResolvedValue(null);
      prismaMock.discountRequest.findFirst.mockResolvedValue({
        id: 77,
        inventoryType: 'NEW_PHONE',
        inventoryId: 1,
        phoneVariantId: null,
        requestedPrice: 47000,
        modifiedPrice: null,
        status: 'APPROVED',
      } as any);
      prismaMock.$transaction.mockImplementation((fn: any) => fn(prismaMock));
      prismaMock.sale.update.mockResolvedValue({
        ...sampleSale(),
        totalPrice: 47000,
        discount: null,
      } as any);

      await saleController.updateSale(req as any, res as any);

      expect(prismaMock.sale.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            discountId: null,
            totalPrice: 47000,
          }),
        })
      );
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should apply a modified discount request price when updating a new phone sale', async () => {
      const req = createMockRequest({
        params: { id: '1' },
        body: { discountId: 88 },
      });
      const res = createMockResponse();

      prismaMock.sale.findUnique.mockResolvedValue({
        ...sampleSale(),
        discount: null,
        discountId: null,
        phoneVariantId: null,
      } as any);
      prismaMock.newPhone.findUnique.mockResolvedValue({
        id: 1,
        basePrice: 50000,
        totalStock: 10,
        isActive: true,
        availability: true,
      } as any);
      prismaMock.discount.findUnique.mockResolvedValue(null);
      prismaMock.discountRequest.findFirst.mockResolvedValue({
        id: 88,
        inventoryType: 'NEW_PHONE',
        inventoryId: 1,
        phoneVariantId: null,
        requestedPrice: 47000,
        modifiedPrice: 45500,
        status: 'MODIFIED',
      } as any);
      prismaMock.$transaction.mockImplementation((fn: any) => fn(prismaMock));
      prismaMock.sale.update.mockResolvedValue({
        ...sampleSale(),
        totalPrice: 45500,
        discount: null,
      } as any);

      await saleController.updateSale(req as any, res as any);

      expect(prismaMock.sale.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            discountId: null,
            totalPrice: 45500,
          }),
        })
      );
      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('deleteSale', () => {
    it('should delete sale and return 200', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.sale.findUnique.mockResolvedValue(sampleSale() as any);
      prismaMock.sale.delete.mockResolvedValue(sampleSale() as any);

      await saleController.deleteSale(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 404 if sale not found', async () => {
      const req = createMockRequest({ params: { id: '999' } });
      const res = createMockResponse();

      prismaMock.sale.findUnique.mockResolvedValue(null);

      await saleController.deleteSale(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('getSaleById', () => {
    it('should return sale by id', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.sale.findUnique.mockResolvedValue({
        ...sampleSale(),
        customer: sampleCustomer(),
        soldBy: sampleUser(),
      } as any);

      await saleController.getSaleById(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 404 if sale not found', async () => {
      const req = createMockRequest({ params: { id: '999' } });
      const res = createMockResponse();

      prismaMock.sale.findUnique.mockResolvedValue(null);

      await saleController.getSaleById(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('getSales', () => {
    it('should return paginated sales', async () => {
      const req = createMockRequest({
        query: { page: '1', limit: '15' },
      });
      const res = createMockResponse();

      prismaMock.sale.findMany.mockResolvedValue([sampleSale()] as any);
      prismaMock.sale.count.mockResolvedValue(1);

      await saleController.getSales(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  // ==================== NEW PHONE SALES TESTS ====================

  describe('createNewPhoneSale', () => {
    it('should create new phone sale and return 201', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        body: {
          customerId: 1,
          inventoryId: 1,
          phoneVariantId: 1,
          quantity: 1,
          paymentMethod: 'CASH',
        },
      });
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue(sampleUser() as any);
      prismaMock.customer.findUnique.mockResolvedValue(sampleCustomer() as any);
      prismaMock.phoneVariant.findUnique.mockResolvedValue({
        id: 1,
        newPhoneId: 1,
        price: 50000,
        stock: 10,
        isActive: true,
      } as any);
      prismaMock.$transaction.mockImplementation((fn: any) => fn(prismaMock));
      prismaMock.sale.create.mockResolvedValue(sampleSale() as any);
      prismaMock.phoneVariant.update.mockResolvedValue({} as any);
      prismaMock.phoneVariant.findMany.mockResolvedValue([{ stock: 9 }] as any);
      prismaMock.newPhone.update.mockResolvedValue({} as any);

      await saleController.createNewPhoneSale(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(201);
    });

    it('should return 400 if payment method missing', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        body: {
          customerId: 1,
          inventoryId: 1,
          quantity: 1,
        },
      });
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue(sampleUser() as any);
      prismaMock.customer.findUnique.mockResolvedValue(sampleCustomer() as any);

      await saleController.createNewPhoneSale(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 404 if customer not found', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        body: {
          customerId: 999,
          inventoryId: 1,
          paymentMethod: 'CASH',
        },
      });
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue(sampleUser() as any);
      prismaMock.customer.findUnique.mockResolvedValue(null);

      await saleController.createNewPhoneSale(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('bulkAddNewPhoneSales', () => {
    it('should create bulk new phone sales and return 201', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        body: {
          customerId: 1,
          paymentMethod: 'CASH',
          items: [{ inventoryId: 1, quantity: 2 }],
        },
      });
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue(sampleUser() as any);
      prismaMock.customer.findUnique.mockResolvedValue(sampleCustomer() as any);
      prismaMock.$transaction.mockImplementation((fn: any) => fn(prismaMock));
      prismaMock.newPhone.findUnique.mockResolvedValue({
        id: 1,
        basePrice: 50000,
        totalStock: 10,
        isActive: true,
      } as any);
      prismaMock.sale.create.mockResolvedValue({
        id: 1,
        inventoryId: 1,
        phoneVariantId: null,
        totalPrice: 100000,
        quantity: 2,
        createdAt: new Date(),
      } as any);
      prismaMock.newPhone.update.mockResolvedValue({} as any);

      await saleController.bulkAddNewPhoneSales(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'New phone sales created successfully',
          sales: expect.any(Array),
        })
      );
    });
  });

  describe('getNewPhoneSales', () => {
    it('should return paginated new phone sales', async () => {
      const req = createMockRequest({
        query: { page: '1', limit: '15' },
      });
      const res = createMockResponse();

      prismaMock.sale.findMany.mockResolvedValue([sampleSale()] as any);
      prismaMock.sale.count.mockResolvedValue(1);

      await saleController.getNewPhoneSales(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          sales: expect.any(Array),
          total: 1,
        })
      );
    });

    it('should filter by storeId', async () => {
      const req = createMockRequest({
        query: { page: '1', limit: '15', storeId: '1' },
      });
      const res = createMockResponse();

      prismaMock.sale.findMany.mockResolvedValue([sampleSale()] as any);
      prismaMock.sale.count.mockResolvedValue(1);

      await saleController.getNewPhoneSales(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  // ==================== OTHER INVENTORY SALES TESTS ====================

  describe('createOtherInventorySale', () => {
    it('should create other inventory sale and return 201', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        body: {
          customerId: 1,
          inventoryType: 'ACCESSORY',
          inventoryId: 1,
          quantity: 2,
          paymentMethod: 'CASH',
        },
      });
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue(sampleUser() as any);
      prismaMock.customer.findUnique.mockResolvedValue(sampleCustomer() as any);
      prismaMock.otherInventory.findUnique.mockResolvedValue({
        id: 1,
        basePrice: 1500,
        stock: 20,
        isActive: true,
        availability: true,
      } as any);
      prismaMock.$transaction.mockImplementation((fn: any) => fn(prismaMock));
      prismaMock.sale.create.mockResolvedValue({
        ...sampleSale(),
        inventoryType: 'ACCESSORY',
        totalPrice: 3000,
      } as any);
      prismaMock.otherInventory.update.mockResolvedValue({} as any);

      await saleController.createOtherInventorySale(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(201);
    });

    it('should return 400 if using NEW_PHONE or OLD_PHONE type', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        body: {
          customerId: 1,
          inventoryType: 'NEW_PHONE',
          inventoryId: 1,
          paymentMethod: 'CASH',
        },
      });
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue(sampleUser() as any);
      prismaMock.customer.findUnique.mockResolvedValue(sampleCustomer() as any);

      await saleController.createOtherInventorySale(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 400 if insufficient stock', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        body: {
          customerId: 1,
          inventoryType: 'ACCESSORY',
          inventoryId: 1,
          quantity: 100,
          paymentMethod: 'CASH',
        },
      });
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue(sampleUser() as any);
      prismaMock.customer.findUnique.mockResolvedValue(sampleCustomer() as any);
      prismaMock.otherInventory.findUnique.mockResolvedValue({
        id: 1,
        basePrice: 1500,
        stock: 5,
        isActive: true,
        availability: true,
      } as any);

      await saleController.createOtherInventorySale(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  describe('getOtherInventorySales', () => {
    it('should return paginated other inventory sales', async () => {
      const req = createMockRequest({
        query: { page: '1', limit: '15' },
      });
      const res = createMockResponse();

      prismaMock.sale.findMany.mockResolvedValue([
        { ...sampleSale(), inventoryType: 'ACCESSORY' },
      ] as any);
      prismaMock.sale.count.mockResolvedValue(1);

      await saleController.getOtherInventorySales(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          sales: expect.any(Array),
          total: 1,
        })
      );
    });

    it('should filter by inventoryType', async () => {
      const req = createMockRequest({
        query: { page: '1', limit: '15', inventoryType: 'CHARGER' },
      });
      const res = createMockResponse();

      prismaMock.sale.findMany.mockResolvedValue([
        { ...sampleSale(), inventoryType: 'CHARGER' },
      ] as any);
      prismaMock.sale.count.mockResolvedValue(1);

      await saleController.getOtherInventorySales(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });
});
