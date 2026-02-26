/* eslint-disable @typescript-eslint/no-explicit-any */
import * as customerController from '../../src/controllers/customerController';
import { prismaMock } from '../setup';
import { createMockRequest, createMockResponse, sampleCustomer } from '../utils/testHelpers';

describe('Customer preferred payment method', () => {
  it('persists preferred payment method on customer create', async () => {
    const req = createMockRequest({
      body: {
        name: 'Customer A',
        phoneNumber: '9876543210',
        preferredPaymentMethod: 'CREDIT_CARD',
      },
    });
    const res = createMockResponse();

    prismaMock.customer.create.mockResolvedValue(sampleCustomer({ preferredPaymentMethod: 'CREDIT_CARD' }) as any);

    await customerController.createCustomer(req as any, res as any);

    expect(prismaMock.customer.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          preferredPaymentMethod: 'CREDIT_CARD',
        }),
      })
    );
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('updates preferred payment method on customer update', async () => {
    const req = createMockRequest({
      params: { id: '1' },
      body: { preferredPaymentMethod: 'DEBIT_CARD' },
    });
    const res = createMockResponse();

    prismaMock.customer.findUnique.mockResolvedValue(sampleCustomer() as any);
    prismaMock.customer.update.mockResolvedValue(sampleCustomer({ preferredPaymentMethod: 'DEBIT_CARD' }) as any);

    await customerController.updateCustomer(req as any, res as any);

    expect(prismaMock.customer.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          preferredPaymentMethod: 'DEBIT_CARD',
        }),
      })
    );
    expect(res.status).toHaveBeenCalledWith(200);
  });
});
