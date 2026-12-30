/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it, jest } from '@jest/globals';
import request from 'supertest';

import { createApp } from '../../src/app.js';
import {
  enqueueBackgroundJob,
  registerQueueHandler,
  runBackgroundQueueTick,
} from '../../src/services/backgroundQueueService.js';
import { withDistributedLock } from '../../src/services/distributedCoordService.js';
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

describe('Integration: Idempotency, Background Queue, OTel Tracing & Stateless Coordination', () => {
  it('replays billing response on duplicate Idempotency-Key and blocks mismatched or concurrent requests', async () => {
    const token = generateAccessToken({ role: 'STORE_MANAGER', userId: 3 });
    prismaMock.user.findUnique.mockResolvedValue({
      id: 3,
      isActive: true,
      role: 'STORE_MANAGER',
      storeId: 1,
    } as any);

    const requestBody = {
      customerId: 5,
      inventoryId: 10,
      paymentMethod: 'CASH',
      phoneVariantId: 22,
      quantity: 1,
    };

    // 1. First request succeeds and stores completed idempotency record
    prismaMock.idempotencyRecord.findUnique.mockResolvedValueOnce(null);
    prismaMock.idempotencyRecord.create.mockResolvedValueOnce({ id: 1 } as any);
    prismaMock.idempotencyRecord.update.mockResolvedValue({ id: 1 } as any);
    prismaMock.customer.findUnique.mockResolvedValue({ id: 5, name: 'Buyer' } as any);
    prismaMock.phoneVariant.findUnique.mockResolvedValue({
      id: 22,
      isActive: true,
      newPhone: { id: 10, storeId: 1 },
      newPhoneId: 10,
      price: 45000,
      stock: 4,
    } as any);
    prismaMock.discountRequest.findFirst.mockResolvedValue(null);

    const txClient = {
      newPhone: { update: jest.fn<any>().mockResolvedValue({ id: 10, totalStock: 3 }) },
      phoneVariant: {
        findMany: jest.fn<any>().mockResolvedValue([{ id: 22, stock: 3 }]),
        update: jest.fn<any>().mockResolvedValue({ id: 22, stock: 3 }),
      },
      sale: {
        create: jest.fn<any>().mockResolvedValue({
          id: 555,
          inventoryId: 10,
          paymentMethod: 'CASH',
          quantity: 1,
          status: 'COMPLETED',
          totalPrice: 45000,
        }),
      },
    };
    prismaMock.$transaction.mockImplementationOnce(async (fn: any) => fn(txClient));

    const firstRes = await request(app)
      .post('/api/v1/sales/new-phone')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', 'bill-key-abc-123')
      .send(requestBody);

    expect(firstRes.status).toBe(201);
    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);

    const savedHash = (prismaMock.idempotencyRecord.create.mock.calls[0]?.[0] as any)?.data
      ?.requestHash;

    // 2. Duplicate double-tap with same key & payload returns replayed response without calling $transaction again
    prismaMock.idempotencyRecord.findUnique.mockResolvedValueOnce({
      expiresAt: new Date(Date.now() + 60_000),
      id: 1,
      key: 'bill-key-abc-123',
      requestHash: savedHash,
      responseBody: firstRes.body,
      status: 'COMPLETED',
      statusCode: 201,
    } as any);

    const replayRes = await request(app)
      .post('/api/v1/sales/new-phone')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', 'bill-key-abc-123')
      .send(requestBody);

    expect(replayRes.status).toBe(201);
    expect(replayRes.headers['x-idempotent-replay']).toBe('true');
    expect(replayRes.body.sale.id).toBe(555);
    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);

    // 3. Reusing the key with modified payload is rejected (409)
    prismaMock.idempotencyRecord.findUnique.mockResolvedValueOnce({
      expiresAt: new Date(Date.now() + 60_000),
      id: 1,
      key: 'bill-key-abc-123',
      requestHash: savedHash,
      responseBody: firstRes.body,
      status: 'COMPLETED',
      statusCode: 201,
    } as any);

    const mismatchRes = await request(app)
      .post('/api/v1/sales/new-phone')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', 'bill-key-abc-123')
      .send({ ...requestBody, quantity: 2 });

    expect(mismatchRes.status).toBe(409);
    expect(mismatchRes.body.code).toBe('IDEMPOTENCY_KEY_MISMATCH');

    // 4. Concurrent tap while PROCESSING returns 409 IDEMPOTENCY_IN_PROGRESS
    prismaMock.idempotencyRecord.findUnique.mockResolvedValueOnce({
      expiresAt: new Date(Date.now() + 60_000),
      id: 2,
      key: 'bill-key-inflight',
      requestHash: savedHash,
      responseBody: null,
      status: 'PROCESSING',
      statusCode: null,
    } as any);

    const inFlightRes = await request(app)
      .post('/api/v1/sales/new-phone')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', 'bill-key-inflight')
      .send(requestBody);

    expect(inFlightRes.status).toBe(409);
    expect(inFlightRes.body.code).toBe('IDEMPOTENCY_IN_PROGRESS');
  });

  it('records OpenTelemetry trace waterfalls and highlights the slowest child step', async () => {
    const token = generateAccessToken({ role: 'ADMIN', userId: 1 });
    prismaMock.user.findUnique.mockResolvedValue({
      id: 1,
      isActive: true,
      role: 'ADMIN',
      storeId: 1,
    } as any);
    prismaMock.newPhone.findMany.mockResolvedValue([] as any);
    prismaMock.newPhone.count.mockResolvedValue(0);

    const incomingTraceId = '4bf92f3577b34da6a3ce929d0e0e4736';
    const res = await request(app)
      .get('/api/v1/newPhones')
      .set('Authorization', `Bearer ${token}`)
      .set('traceparent', `00-${incomingTraceId}-00f067aa0ba902b7-01`);

    expect(res.status).toBe(200);
    expect(res.headers['x-trace-id']).toBe(incomingTraceId);
    expect(res.headers.traceparent).toMatch(new RegExp(`^00-${incomingTraceId}-[a-f0-9]{16}-01$`));

    const traceRes = await request(app).get(`/api/v1/health/traces/${incomingTraceId}`);
    expect(traceRes.status).toBe(200);
    expect(traceRes.body.trace.traceId).toBe(incomingTraceId);
    expect(traceRes.body.trace.spans.length).toBeGreaterThanOrEqual(2);
    expect(traceRes.body.trace.slowestStep).toEqual(
      expect.objectContaining({
        durationMs: expect.any(Number),
        name: expect.stringMatching(/^(middleware\.|controller\.|db\.)/),
      })
    );
  });

  it('enqueues and atomically processes durable background jobs across retries', async () => {
    const handler = jest
      .fn<any>()
      .mockRejectedValueOnce(new Error('transient upstream error'))
      .mockResolvedValueOnce(undefined);
    registerQueueHandler('MESSAGES', 'TEST_MSG_JOB', handler);

    prismaMock.backgroundJob.create.mockResolvedValue({
      id: 77,
      jobType: 'TEST_MSG_JOB',
      queue: 'MESSAGES',
      status: 'QUEUED',
    } as any);

    const enqueued = await enqueueBackgroundJob({
      jobType: 'TEST_MSG_JOB',
      payload: { campaignId: 12 },
      queue: 'MESSAGES',
    });
    expect(enqueued.id).toBe(77);

    // Attempt 1 claims job, fails, and re-queues with backoff
    prismaMock.backgroundJob.updateMany
      .mockResolvedValueOnce({ count: 0 }) // stale lock cleanup
      .mockResolvedValueOnce({ count: 1 }); // atomic claim
    prismaMock.backgroundJob.findMany.mockResolvedValueOnce([
      {
        attempts: 0,
        id: 77,
        jobType: 'TEST_MSG_JOB',
        maxAttempts: 3,
        payload: { campaignId: 12 },
        queue: 'MESSAGES',
        runAt: new Date(),
      } as any,
    ]);
    prismaMock.backgroundJob.update.mockResolvedValue({ id: 77 } as any);

    await runBackgroundQueueTick({ maxJobs: 1, queue: 'MESSAGES' });

    expect(handler).toHaveBeenCalledTimes(1);
    expect(prismaMock.backgroundJob.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          lastError: 'transient upstream error',
          status: 'QUEUED',
        }),
        where: { id: 77 },
      })
    );

    // Attempt 2 completes cleanly
    prismaMock.backgroundJob.updateMany
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 1 });
    prismaMock.backgroundJob.findMany.mockResolvedValueOnce([
      {
        attempts: 1,
        id: 77,
        jobType: 'TEST_MSG_JOB',
        maxAttempts: 3,
        payload: { campaignId: 12 },
        queue: 'MESSAGES',
        runAt: new Date(),
      } as any,
    ]);

    await runBackgroundQueueTick({ maxJobs: 1, queue: 'MESSAGES' });

    expect(handler).toHaveBeenCalledTimes(2);
    expect(prismaMock.backgroundJob.update).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          lastError: null,
          status: 'COMPLETED',
        }),
        where: { id: 77 },
      })
    );
  });

  it('prevents duplicate execution when another replica holds the distributed PostgreSQL lock', async () => {
    prismaMock.distributedLock.updateMany.mockResolvedValue({ count: 0 });
    prismaMock.distributedLock.findUnique.mockResolvedValue({
      expiresAt: new Date(Date.now() + 60_000),
      lockKey: 'cron:minute-worker',
      ownerId: 'other-server-replica-2',
    } as any);

    const task = jest.fn<any>().mockResolvedValue('ran');
    const result = await withDistributedLock('cron:minute-worker', 55_000, task);

    expect(result.acquired).toBe(false);
    expect(task).not.toHaveBeenCalled();
  });
});
