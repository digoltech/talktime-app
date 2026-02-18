import { describe, it, expect, jest, beforeEach } from '@jest/globals';

import { prisma } from '../../src/configs/database';
import { dispatchGupShupMessages } from '../../src/workers/gupshup/gupshupDispatcher.js';

// Mock Prisma
jest.mock('../../src/configs/database', () => ({
  prisma: {
    store: {
      findUnique: jest.fn(),
    },
    whatsAppMessageLog: {
      findMany: jest.fn(),
      update: jest.fn(),
      findUnique: jest.fn(),
    },
    campaignRecipient: {
      updateMany: jest.fn(),
    },
    campaign: {
      update: jest.fn(),
    },
  },
}));

// Mock GupShupClient factory
// Implementation: we mock what 'createGupShupClient' returns
const mockSendTemplate = jest.fn();
const mockSendText = jest.fn();

jest.mock('../../src/workers/gupshup/gupshupClient', () => ({
  createGupShupClient: jest.fn(() => ({
    sendTemplate: mockSendTemplate,
    sendText: mockSendText,
  })),
}));

// Mock utils
jest.mock('../../src/utils/encryption', () => ({
  decrypt: jest.fn((val) => `decrypted-${val}`),
}));

describe('GupShupDispatcher', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockSendTemplate.mockReset();
    });

  it('should process pending messages successfully', async () => {
    // Setup Mocks
    (prisma.whatsAppMessageLog.findMany as jest.Mock).mockResolvedValue([
      {
        id: 1,
        storeId: 10,
        phoneNumber: '919876543210',
        templateName: 'hello_world',
        messageContent: JSON.stringify({ bodyParams: ['User'] }),
        retryCount: 0,
        createdAt: new Date(),
        campaignId: 100,
        customerId: 50,
      },
    ]);

    (prisma.store.findUnique as jest.Mock).mockResolvedValue({
      id: 10,
      name: 'Test Store',
      whatsappPhoneNumberId: '917000000000',
      whatsappBusinessAccId: 'app-1',
      whatsappAccessToken: 'encrypted-token',
    });

    mockSendTemplate.mockResolvedValue({
      success: true,
      messageId: 'gup-123',
    });

    // Execute
    const result = await dispatchGupShupMessages();

    // Verify
    expect(result.sent).toBe(1);
    expect(result.failed).toBe(0);
    
    // Check Client Call
    expect(mockSendTemplate).toHaveBeenCalledWith(
        '919876543210',
        'hello_world',
        ['User'],
        undefined,
        undefined
    );

    // Check DB Status Update
    expect(prisma.whatsAppMessageLog.update).toHaveBeenCalledWith(
        expect.objectContaining({
            where: { id: 1 },
            data: expect.objectContaining({ status: 'SENT', messageId: 'gup-123' })
        })
    );
  });

  it('should handle failed store config', async () => {
      // Mock store not found or missing fields
      (prisma.whatsAppMessageLog.findMany as jest.Mock).mockResolvedValue([
          { id: 2, storeId: 99, phoneNumber: '123' }
      ]);
      (prisma.store.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await dispatchGupShupMessages();

      expect(result.failed).toBe(1);
      expect(prisma.whatsAppMessageLog.update).toHaveBeenCalledWith(
          expect.objectContaining({
              where: { id: 2 },
              data: expect.objectContaining({ status: 'PENDING', failureReason: expect.stringContaining('not configured') })
          })
      );
  });
});
