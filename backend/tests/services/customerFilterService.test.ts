/* eslint-disable @typescript-eslint/no-explicit-any */
import { filterCustomers } from '../../src/services/crm/customerFilterService';
import { prismaMock } from '../setup';

describe('customerFilterService', () => {
  it('filters customers by preferred payment methods', async () => {
    prismaMock.customer.findMany.mockResolvedValue([
      {
        id: 1,
        name: 'A',
        phoneNumber: '9999999999',
        email: null,
        city: 'X',
        state: 'Y',
        role: 'CUSTOMER',
        preferredPaymentMethod: 'CREDIT_CARD',
        tags: [],
        lastInteraction: null,
      },
    ] as any);
    prismaMock.customer.count.mockResolvedValue(1);

    const result = await filterCustomers({
      preferredPaymentMethods: ['CREDIT_CARD'],
      limit: 10,
      offset: 0,
    });

    expect(prismaMock.customer.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          preferredPaymentMethod: { in: ['CREDIT_CARD'] },
        }),
      })
    );
    expect(result.totalCount).toBe(1);
    expect(result.customers[0]?.preferredPaymentMethod).toBe('CREDIT_CARD');
  });
});
