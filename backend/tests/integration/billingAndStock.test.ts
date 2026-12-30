/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it, jest } from '@jest/globals';
import request from 'supertest';

import { createApp } from '../../src/app.js';
import * as crmEventService from '../../src/services/crm/crmEventService.js';
import { generateAccessToken } from '../../src/utils/tokenUtils.js';
import { prismaMock } from '../setup.js';

jest.mock('../../src/services/emailService', () => ({
  sendRegistrationOtpEmail: jest.fn<any>().mockResolvedValue(true),
  sendRegistrationSuccessEmail: jest.fn<any>().mockResolvedValue(true),
  sendResetPasswordOtpEmail: jest.fn<any>().mockResolvedValue(true),
  sendResetPasswordSuccessEmail: jest.fn<any>().mockResolvedValue(true),
}));

jest.mock('../../src/services/crm/crmEventService', () => ({
  CRMEvent: {
    SALE_COMPLETED: 'SALE_COMPLETED',
  },
  handleCRMEvent: jest.fn<any>().mockResolvedValue(undefined),
}));

const app = createApp();

describe('Integration: Billing, Stock, RBAC, Compression & Observability', () => {
  it('propagates X-Correlation-ID, exposes p95 latency metrics, and compresses large responses with Brotli', async () => {
    // Record several requests first so /health/metrics latency payload exceeds Brotli's 512B threshold
    for (let i = 0; i < 6; i += 1) {
      await request(app).get(`/api/v1/health/live?probe=${i}`);
    }

    const token = generateAccessToken({ role: 'ADMIN', userId: 1 });
    prismaMock.user.findUnique.mockResolvedValue({
      id: 1,
      isActive: true,
      role: 'ADMIN',
      storeId: 1,
    } as any);
    prismaMock.newPhone.findMany.mockResolvedValue(
      Array.from({ length: 8 }, (_, idx) => ({
        availability: true,
        baseColor: 'Black',
        basePrice: 50000 + idx * 1000,
        baseRam: '8GB',
        baseStorage: '128GB',
        brand: 'Samsung',
        id: idx + 1,
        model: `Galaxy S25 Edition ${idx + 1}`,
        store: { id: 1, name: 'Main Store' },
        totalStock: 5,
        variants: [],
      })) as any
    );
    prismaMock.newPhone.count.mockResolvedValue(8);

    const stockBrRes = await request(app)
      .get('/api/v1/newPhones?page=1&limit=20')
      .set('Authorization', `Bearer ${token}`)
      .set('Accept-Encoding', 'br')
      .set('X-Correlation-ID', 'integ-corr-123');

    expect(stockBrRes.status).toBe(200);
    expect(stockBrRes.headers['x-correlation-id']).toBe('integ-corr-123');
    expect(stockBrRes.headers['content-encoding']).toBe('br');
    expect(stockBrRes.body.newPhones).toHaveLength(8);

    const metricsRes = await request(app).get('/api/v1/health/metrics');
    expect(metricsRes.status).toBe(200);
    expect(metricsRes.body.overallLatency).toEqual(
      expect.objectContaining({
        p50: expect.any(Number),
        p95: expect.any(Number),
        p99: expect.any(Number),
        sampleSize: expect.any(Number),
      })
    );
  });

  it('enforces store isolation across stock list and stock detail endpoints', async () => {
    const token = generateAccessToken({ role: 'EMPLOYEE', userId: 7 });
    prismaMock.user.findUnique.mockResolvedValue({
      id: 7,
      isActive: true,
      role: 'EMPLOYEE',
      storeId: 1,
    } as any);

    // Requesting another store's list returns 403
    const crossStoreRes = await request(app)
      .get('/api/v1/newPhones?storeId=99')
      .set('Authorization', `Bearer ${token}`);

    expect(crossStoreRes.status).toBe(403);

    // Scoped list forces storeId: 1 cleanly
    prismaMock.newPhone.findMany.mockResolvedValue([] as any);
    prismaMock.newPhone.count.mockResolvedValue(0);

    const ownStoreRes = await request(app)
      .get('/api/v1/newPhones?page=1&limit=25')
      .set('Authorization', `Bearer ${token}`);

    expect(ownStoreRes.status).toBe(200);
    expect(ownStoreRes.body.limit).toBe(25);
    expect(prismaMock.newPhone.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 25,
        where: expect.objectContaining({ isActive: true, storeId: 1 }),
      })
    );

    // Fetching a single phone belonging to store 2 returns 403
    prismaMock.newPhone.findUnique.mockResolvedValue({
      id: 10,
      model: 'iPhone 16',
      store: { id: 2, name: 'Other Branch' },
      variants: [],
    } as any);

    const crossDetailRes = await request(app)
      .get('/api/v1/newPhones/10')
      .set('Authorization', `Bearer ${token}`);

    expect(crossDetailRes.status).toBe(403);
  });

  it('validates stock payloads and runs new-phone billing transaction cleanly', async () => {
    const token = generateAccessToken({ role: 'STORE_MANAGER', userId: 3 });

    // Zod rejects incomplete stock creation payload
    prismaMock.user.findUnique.mockResolvedValue({
      id: 3,
      isActive: true,
      role: 'STORE_MANAGER',
      storeId: 1,
    } as any);

    const invalidStockRes = await request(app)
      .post('/api/v1/newPhones/add')
      .set('Authorization', `Bearer ${token}`)
      .send({ brand: 'Apple' });

    expect(invalidStockRes.status).toBe(400);

    // Billing fails cleanly with 400 if requested variant stock is insufficient
    prismaMock.customer.findUnique.mockResolvedValue({ id: 5, name: 'Customer A' } as any);
    prismaMock.phoneVariant.findUnique.mockResolvedValue({
      id: 22,
      isActive: true,
      newPhone: { id: 10, storeId: 1 },
      newPhoneId: 10,
      price: 50000,
      stock: 1,
    } as any);

    const outOfStockSale = await request(app)
      .post('/api/v1/sales/new-phone')
      .set('Authorization', `Bearer ${token}`)
      .send({
        customerId: 5,
        inventoryId: 10,
        paymentMethod: 'CASH',
        phoneVariantId: 22,
        quantity: 2,
      });

    expect(outOfStockSale.status).toBe(400);
    expect(outOfStockSale.body.message).toMatch(/insufficient stock/i);

    // Valid billing creates sale, decrements variant stock, and syncs parent newPhone totalStock
    prismaMock.phoneVariant.findUnique.mockResolvedValue({
      id: 22,
      isActive: true,
      newPhone: { id: 10, storeId: 1 },
      newPhoneId: 10,
      price: 50000,
      stock: 3,
    } as any);
    prismaMock.discountRequest.findFirst.mockResolvedValue(null);

    const txClient = {
      newPhone: {
        update: jest.fn<any>().mockResolvedValue({ id: 10, totalStock: 2 }),
      },
      phoneVariant: {
        findMany: jest.fn<any>().mockResolvedValue([{ id: 22, stock: 2 }]),
        update: jest.fn<any>().mockResolvedValue({ id: 22, stock: 2 }),
      },
      sale: {
        create: jest.fn<any>().mockResolvedValue({
          id: 901,
          inventoryId: 10,
          paymentMethod: 'CASH',
          quantity: 1,
          status: 'COMPLETED',
          totalPrice: 50000,
        }),
      },
    };
    prismaMock.$transaction.mockImplementation(async (fn: any) => fn(txClient));

    const okSaleRes = await request(app)
      .post('/api/v1/sales/new-phone')
      .set('Authorization', `Bearer ${token}`)
      .send({
        customerId: 5,
        inventoryId: 10,
        paymentMethod: 'CASH',
        phoneVariantId: 22,
        quantity: 1,
      });

    expect(okSaleRes.status).toBe(201);
    expect(txClient.phoneVariant.update).toHaveBeenCalledWith({
      data: { stock: { decrement: 1 } },
      where: { id: 22 },
    });
    expect(txClient.newPhone.update).toHaveBeenCalledWith({
      data: { availability: true, totalStock: 2 },
      where: { id: 10 },
    });
    expect(crmEventService.handleCRMEvent).toHaveBeenCalled();
  });
});
