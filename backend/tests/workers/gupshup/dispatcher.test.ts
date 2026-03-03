import { describe, it, expect, jest, beforeEach } from '@jest/globals';

import { dispatchGupShupMessages } from '@src/workers/gupshup/gupshupDispatcher';
import { processPendingMessages } from '@src/services/whatsappSimulatorService';

jest.mock('@src/services/whatsappSimulatorService', () => ({
  processPendingMessages: jest.fn(),
}));

describe('GupShupDispatcher', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

  it('should delegate pending message processing to the simulator', async () => {
    (processPendingMessages as jest.Mock).mockImplementation(async () => ({
      total: 1,
      sent: 1,
      failed: 0,
      errors: [],
    }));

    const result = await dispatchGupShupMessages();

    expect(processPendingMessages).toHaveBeenCalledTimes(1);
    expect(result.total).toBe(1);
    expect(result.sent).toBe(1);
    expect(result.failed).toBe(0);
  });

  it('should return simulator errors when processing fails', async () => {
      (processPendingMessages as jest.Mock).mockImplementation(async () => ({
          total: 1,
          sent: 1,
          failed: 1,
          errors: [{ logId: 2, error: 'Simulated provider delivery failure' }],
      }));

      const result = await dispatchGupShupMessages();

      expect(result.failed).toBe(1);
      expect(result.errors).toHaveLength(1);
  });
});
