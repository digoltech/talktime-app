/* eslint-disable @typescript-eslint/no-explicit-any */

// Sync Controller Tests
import * as syncController from '../../src/controllers/syncController';
import { prismaMock } from '../setup';
import {
  createMockRequest,
  createMockResponse,
} from '../utils/testHelpers';

// Mock axios
jest.mock('axios', () => ({
  get: jest.fn().mockResolvedValue({
    data: {
      data: [
        { id: '1', brand: 'Apple', model: 'iPhone 15' },
      ],
    },
  }),
}));

describe('SyncController', () => {
  describe('syncInventory', () => {
    it('should sync inventory and return 200', async () => {
      const req = createMockRequest({
        query: { storeId: '1' },
      });
      const res = createMockResponse();

      prismaMock.store.findUnique.mockResolvedValue({
        id: 1,
        name: 'Test Store',
      } as any);
      prismaMock.newPhone.findFirst.mockResolvedValue(null);
      prismaMock.newPhone.create.mockResolvedValue({
        id: 1,
        brand: 'Apple',
      } as any);

      await syncController.syncInventory(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 500 on sync error', async () => {
      const req = createMockRequest({ query: {} });
      const res = createMockResponse();

      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const axios = require('axios');
      axios.get.mockRejectedValueOnce(new Error('Network error'));

      await syncController.syncInventory(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('syncSales', () => {
    it('should sync sales and return 200', async () => {
      const req = createMockRequest({
        query: { storeId: '1' },
      });
      const res = createMockResponse();

      prismaMock.store.findUnique.mockResolvedValue({
        id: 1,
        name: 'Test Store',
      } as any);

      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const axios = require('axios');
      axios.get.mockResolvedValueOnce({
        data: {
          data: [
            { id: '1', total: 50000, customer: 'Test' },
          ],
        },
      });

      await syncController.syncSales(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });
});
