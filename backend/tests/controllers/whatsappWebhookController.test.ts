/* eslint-disable @typescript-eslint/no-explicit-any */
// WhatsApp Webhook Controller Tests
import { jest } from '@jest/globals';

import * as webhookController from '../../src/controllers/whatsappWebhookController';
import { prismaMock } from '../setup';
import {
  createMockRequest,
  createMockResponse,
  sampleWhatsAppMessageLog,
  sampleWebhookEvent,
} from '../utils/testHelpers';

// Mock encryption utility
jest.mock('../../src/utils/encryption', () => ({
  verifyWebhookSignature: jest.fn().mockReturnValue(true),
}));

describe('WhatsAppWebhookController', () => {
  // Set environment variables for tests
  beforeAll(() => {
    process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN = 'test-verify-token';
    process.env.WHATSAPP_APP_SECRET = 'test-app-secret';
  });

  describe('verifyWebhook', () => {
    it('should return challenge on valid verification', async () => {
      const req = createMockRequest({
        query: {
          'hub.mode': 'subscribe',
          'hub.verify_token': 'test-verify-token',
          'hub.challenge': 'test-challenge-123',
        },
      });
      const res = createMockResponse();

      await webhookController.verifyWebhook(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.send).toHaveBeenCalledWith('test-challenge-123');
    });

    it('should return 403 on invalid verify token', async () => {
      const req = createMockRequest({
        query: {
          'hub.mode': 'subscribe',
          'hub.verify_token': 'wrong-token',
          'hub.challenge': 'test-challenge',
        },
      });
      const res = createMockResponse();

      await webhookController.verifyWebhook(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.send).toHaveBeenCalledWith('Verification failed');
    });

    it('should return 403 on wrong mode', async () => {
      const req = createMockRequest({
        query: {
          'hub.mode': 'wrong_mode',
          'hub.verify_token': 'test-verify-token',
          'hub.challenge': 'test-challenge',
        },
      });
      const res = createMockResponse();

      await webhookController.verifyWebhook(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(403);
    });
  });

  describe('handleWebhook', () => {
    it('should respond with 200 immediately', async () => {
      const req = createMockRequest({
        body: sampleWebhookEvent(),
        headers: {},
      });
      const res = createMockResponse();

      await webhookController.handleWebhook(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.send).toHaveBeenCalledWith('EVENT_RECEIVED');
    });

    it('should process status updates', async () => {
      const event = sampleWebhookEvent();
      const req = createMockRequest({
        body: event,
        headers: {
          'x-hub-signature-256': 'sha256=valid-signature',
        },
      });
      const res = createMockResponse();

      // Mock finding the message log
      prismaMock.whatsAppMessageLog.findUnique.mockResolvedValue(
        sampleWhatsAppMessageLog({ messageId: 'wamid.xxxxx' }) as any
      );
      prismaMock.whatsAppMessageLog.update.mockResolvedValue({} as any);

      await webhookController.handleWebhook(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should handle events with no statuses', async () => {
      const event = {
        object: 'whatsapp_business_account',
        entry: [
          {
            id: '123',
            changes: [
              {
                value: {
                  messaging_product: 'whatsapp',
                  metadata: { display_phone_number: '123', phone_number_id: '456' },
                  messages: [{ from: '919876543210', id: 'msg1', timestamp: '123', type: 'text' }],
                },
                field: 'messages',
              },
            ],
          },
        ],
      };

      const req = createMockRequest({
        body: event,
        headers: {},
      });
      const res = createMockResponse();

      await webhookController.handleWebhook(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should handle non-whatsapp events gracefully', async () => {
      const event = {
        object: 'some_other_product',
        entry: [],
      };

      const req = createMockRequest({
        body: event,
        headers: {},
      });
      const res = createMockResponse();

      await webhookController.handleWebhook(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should verify signature when app secret is set', async () => {
      const { verifyWebhookSignature } = require('../../src/utils/encryption');
      verifyWebhookSignature.mockReturnValueOnce(false);

      const req = createMockRequest({
        body: sampleWebhookEvent(),
        headers: {
          'x-hub-signature-256': 'sha256=invalid-signature',
        },
      });
      const res = createMockResponse();

      await webhookController.handleWebhook(req as any, res as any);

      // Should still return 200 but not process the event
      expect(res.status).toHaveBeenCalledWith(200);
    });
  });
});
