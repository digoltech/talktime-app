/* eslint-disable @typescript-eslint/no-explicit-any */

// Store Controller Tests
import { jest } from '@jest/globals';

import * as storeController from '../../src/controllers/storeController';
import { prismaMock } from '../setup';
import {
  createMockRequest,
  createMockResponse,
  createAuthenticatedRequest,
  sampleStore,
} from '../utils/testHelpers';

// Mock encryption utility
jest.mock('../src/utils/encryption', () => ({
  encrypt: jest.fn().mockReturnValue('encrypted-token'),
  decrypt: jest.fn().mockReturnValue('decrypted-token'),
  safeEncrypt: jest.fn().mockReturnValue('encrypted-token'),
  safeDecrypt: jest.fn().mockReturnValue('decrypted-token'),
}));

// Mock global fetch for WhatsApp API calls
global.fetch = jest.fn() as any;

describe('StoreController', () => {
  beforeEach(() => {
    (global.fetch as any).mockReset();
  });

  describe('addStore', () => {
    it('should create a store and return 201', async () => {
      const req = createMockRequest({
        body: {
          name: 'New Store',
          address: '123 Main St',
          city: 'City',
          state: 'State',
          pinCode: '123456',
          phone: '1234567890',
        },
      });
      const res = createMockResponse();

      prismaMock.store.findFirst.mockResolvedValue(null);
      prismaMock.store.create.mockResolvedValue(sampleStore() as any);

      await storeController.addStore(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Store created successfully' })
      );
    });

    it('should return 400 if store already exists', async () => {
      const req = createMockRequest({
        body: { name: 'Existing Store', phone: '1234567890' },
      });
      const res = createMockResponse();

      prismaMock.store.findFirst.mockResolvedValue(sampleStore() as any);

      await storeController.addStore(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  describe('updateStore', () => {
    it('should update store and return 200', async () => {
      const req = createMockRequest({
        params: { id: '1' },
        body: { name: 'Updated Store' },
      });
      const res = createMockResponse();

      prismaMock.store.findUnique.mockResolvedValue(sampleStore() as any);
      prismaMock.store.update.mockResolvedValue({
        ...sampleStore(),
        name: 'Updated Store',
      } as any);

      await storeController.updateStore(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 404 if store not found', async () => {
      const req = createMockRequest({
        params: { id: '999' },
        body: { name: 'Test' },
      });
      const res = createMockResponse();

      prismaMock.store.findUnique.mockResolvedValue(null);

      await storeController.updateStore(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('deleteStore', () => {
    it('should soft delete store and return 200', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.store.findUnique.mockResolvedValue(sampleStore() as any);
      prismaMock.store.update.mockResolvedValue({
        ...sampleStore(),
        isActive: false,
      } as any);

      await storeController.deleteStore(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 404 if store not found', async () => {
      const req = createMockRequest({ params: { id: '999' } });
      const res = createMockResponse();

      prismaMock.store.findUnique.mockResolvedValue(null);

      await storeController.deleteStore(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('getAllStores', () => {
    it('should return paginated stores list', async () => {
      const req = createMockRequest({ query: { page: '1', limit: '15' } });
      const res = createMockResponse();

      prismaMock.store.findMany.mockResolvedValue([sampleStore()] as any);
      prismaMock.store.count.mockResolvedValue(1);

      await storeController.getAllStores(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.any(Array),
          pagination: expect.objectContaining({
            page: 1,
            limit: 15,
            total: 1,
            totalPages: 1,
          }),
        })
      );
    });

    it('should search across name, address, city, and state', async () => {
      const req = createMockRequest({ query: { search: 'main' } });
      const res = createMockResponse();

      prismaMock.store.findMany.mockResolvedValue([sampleStore()] as any);
      prismaMock.store.count.mockResolvedValue(1);

      await storeController.getAllStores(req as any, res as any);

      expect(prismaMock.store.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            isActive: true,
            OR: [
              { name: { contains: 'main', mode: 'insensitive' } },
              { address: { contains: 'main', mode: 'insensitive' } },
              { city: { contains: 'main', mode: 'insensitive' } },
              { state: { contains: 'main', mode: 'insensitive' } },
            ],
          }),
        })
      );
    });

    it('should apply city and state filters alongside search', async () => {
      const req = createMockRequest({
        query: { search: 'tulip', city: 'Vadodara', state: 'Gujarat' },
      });
      const res = createMockResponse();

      prismaMock.store.findMany.mockResolvedValue([sampleStore()] as any);
      prismaMock.store.count.mockResolvedValue(1);

      await storeController.getAllStores(req as any, res as any);

      expect(prismaMock.store.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            city: { contains: 'Vadodara', mode: 'insensitive' },
            state: { contains: 'Gujarat', mode: 'insensitive' },
            OR: [
              { name: { contains: 'tulip', mode: 'insensitive' } },
              { address: { contains: 'tulip', mode: 'insensitive' } },
              { city: { contains: 'tulip', mode: 'insensitive' } },
              { state: { contains: 'tulip', mode: 'insensitive' } },
            ],
          }),
        })
      );
    });
  });

  describe('getStoreById', () => {
    it('should return store by id', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.store.findUnique.mockResolvedValue(sampleStore() as any);

      await storeController.getStoreById(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 404 if store not found', async () => {
      const req = createMockRequest({ params: { id: '999' } });
      const res = createMockResponse();

      prismaMock.store.findUnique.mockResolvedValue(null);

      await storeController.getStoreById(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('reactivateStore', () => {
    it('should reactivate store and return 200', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.store.findUnique.mockResolvedValue({
        ...sampleStore(),
        isActive: false,
      } as any);
      prismaMock.store.update.mockResolvedValue(sampleStore() as any);

      await storeController.reactivateStore(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('getDeactivatedStores', () => {
    it('should return deactivated stores', async () => {
      const req = createMockRequest({ query: {} });
      const res = createMockResponse();

      prismaMock.store.findMany.mockResolvedValue([
        { ...sampleStore(), isActive: false },
      ] as any);
      prismaMock.store.count.mockResolvedValue(1);

      await storeController.getDeactivatedStores(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('exportStores', () => {
    it('should export stores with current filters', async () => {
      const req = createMockRequest({
        body: {
          city: 'Vadodara',
          format: 'csv',
          search: 'tulip',
          state: 'Gujarat',
        },
      });
      const res = createMockResponse();

      prismaMock.store.findMany.mockResolvedValue([
        sampleStore({
          address: 'Tulip Complex',
          city: 'Vadodara',
          name: 'Alkapuri',
          state: 'Gujarat',
        }),
      ] as any);

      await storeController.exportStores(req as any, res as any);

      expect(prismaMock.store.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            isActive: true,
            city: { contains: 'Vadodara', mode: 'insensitive' },
            state: { contains: 'Gujarat', mode: 'insensitive' },
            OR: [
              { name: { contains: 'tulip', mode: 'insensitive' } },
              { address: { contains: 'tulip', mode: 'insensitive' } },
              { city: { contains: 'tulip', mode: 'insensitive' } },
              { state: { contains: 'tulip', mode: 'insensitive' } },
            ],
          }),
        })
      );
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Stores exported successfully',
          success: true,
          data: expect.objectContaining({
            contentBase64: expect.any(String),
            fileName: expect.stringContaining('stores-export-'),
            totalRows: 1,
          }),
        })
      );
    });
  });

  // WhatsApp Configuration Tests
  describe('updateWhatsAppConfig', () => {
    it('should update WhatsApp config and return 200', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        params: { id: '1' },
        body: {
          whatsappPhoneNumberId: '123456',
          whatsappBusinessAccId: '789012',
          whatsappAccessToken: 'test-token',
        },
      });
      const res = createMockResponse();

      prismaMock.store.findUnique.mockResolvedValue(sampleStore() as any);
      prismaMock.store.update.mockResolvedValue({
        ...sampleStore(),
        whatsappPhoneNumberId: '123456',
        whatsappBusinessAccId: '789012',
      } as any);

      await storeController.updateWhatsAppConfig(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          configured: true,
          whatsappPhoneNumberId: '123456',
        })
      );
    });

    it('should return 401 if user not authenticated', async () => {
      const req = createMockRequest({
        params: { id: '1' },
        body: {
          whatsappPhoneNumberId: '123',
          whatsappBusinessAccId: '456',
          whatsappAccessToken: 'token',
        },
      });
      const res = createMockResponse();

      await storeController.updateWhatsAppConfig(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('should return 404 if store not found', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        params: { id: '999' },
        body: {
          whatsappPhoneNumberId: '123',
          whatsappBusinessAccId: '456',
          whatsappAccessToken: 'token',
        },
      });
      const res = createMockResponse();

      prismaMock.store.findUnique.mockResolvedValue(null);

      await storeController.updateWhatsAppConfig(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should return 400 if required fields missing', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        params: { id: '1' },
        body: {
          whatsappPhoneNumberId: '123',
          // Missing other required fields
        },
      });
      const res = createMockResponse();

      prismaMock.store.findUnique.mockResolvedValue(sampleStore() as any);

      await storeController.updateWhatsAppConfig(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  describe('getWhatsAppConfigStatus', () => {
    it('should return WhatsApp config status', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.store.findUnique.mockResolvedValue({
        ...sampleStore(),
        whatsappPhoneNumberId: '123456',
        whatsappBusinessAccId: '789012',
        whatsappAccessToken: 'encrypted-token',
      } as any);

      await storeController.getWhatsAppConfigStatus(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          isConfigured: true,
          hasAccessToken: true,
        })
      );
    });

    it('should return isConfigured false if not configured', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.store.findUnique.mockResolvedValue(sampleStore() as any);

      await storeController.getWhatsAppConfigStatus(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          isConfigured: false,
          hasAccessToken: false,
        })
      );
    });

    it('should return 404 if store not found', async () => {
      const req = createMockRequest({ params: { id: '999' } });
      const res = createMockResponse();

      prismaMock.store.findUnique.mockResolvedValue(null);

      await storeController.getWhatsAppConfigStatus(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('testWhatsAppConnection', () => {
    it('should test connection and return success', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.store.findUnique.mockResolvedValue({
        ...sampleStore(),
        whatsappPhoneNumberId: '123456',
        whatsappBusinessAccId: '789012',
        whatsappAccessToken: 'encrypted-token',
      } as any);

      (global.fetch as any).mockResolvedValue({
        ok: true,
        json: async () => ({
          verified_name: 'Test Business',
          display_phone_number: '+1 555 000 0000',
          quality_rating: 'GREEN',
        }),
      });

      await storeController.testWhatsAppConnection(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          connectionStatus: 'success',
        })
      );
    });

    it('should return 400 if WhatsApp not configured', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.store.findUnique.mockResolvedValue(sampleStore() as any);

      await storeController.testWhatsAppConnection(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return error on API failure', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.store.findUnique.mockResolvedValue({
        ...sampleStore(),
        whatsappPhoneNumberId: '123456',
        whatsappBusinessAccId: '789012',
        whatsappAccessToken: 'encrypted-token',
      } as any);

      (global.fetch as any).mockResolvedValue({
        ok: false,
        json: async () => ({
          error: { message: 'Invalid token', code: 190 },
        }),
      });

      await storeController.testWhatsAppConnection(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  describe('clearWhatsAppConfig', () => {
    it('should clear WhatsApp config and return 200', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        params: { id: '1' },
      });
      const res = createMockResponse();

      prismaMock.store.findUnique.mockResolvedValue({
        ...sampleStore(),
        whatsappPhoneNumberId: '123',
        whatsappBusinessAccId: '456',
        whatsappAccessToken: 'token',
      } as any);
      prismaMock.store.update.mockResolvedValue(sampleStore() as any);

      await storeController.clearWhatsAppConfig(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          configured: false,
        })
      );
    });

    it('should return 401 if user not authenticated', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      await storeController.clearWhatsAppConfig(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('should return 404 if store not found', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        params: { id: '999' },
      });
      const res = createMockResponse();

      prismaMock.store.findUnique.mockResolvedValue(null);

      await storeController.clearWhatsAppConfig(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });
});
