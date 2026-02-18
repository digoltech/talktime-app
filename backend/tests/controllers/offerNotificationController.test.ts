/* eslint-disable @typescript-eslint/no-explicit-any */
// Offer Notification Controller Tests
import { jest } from '@jest/globals';

import * as offerController from '../../src/controllers/offerNotificationController';
import {
  createMockRequest,
  createMockResponse,
  createAuthenticatedRequest,
} from '../utils/testHelpers';

// Mock offer notification service
jest.mock('../../src/services/crm/offerNotificationService', () => ({
  triggerOfferNotification: jest.fn().mockResolvedValue({
    campaignId: 1,
    recipientCount: 50,
    queuedCount: 50,
  }),
  scheduleOfferNotification: jest.fn().mockResolvedValue({
    campaignId: 2,
    scheduledAt: new Date('2026-01-20T10:00:00Z'),
  }),
}));

describe('OfferNotificationController', () => {
  describe('sendOfferNotification', () => {
    it('should send offer notification and return 200', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        body: {
          offerTitle: 'Big Sale',
          offerDescription: '50% off on all items',
          templateName: 'offer_blast',
        },
      });
      const res = createMockResponse();

      await offerController.sendOfferNotification(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          campaignId: 1,
          queuedCount: 50,
          status: 'SENDING',
        })
      );
    });

    it('should return 401 if user not authenticated', async () => {
      const req = createMockRequest({
        body: {
          offerTitle: 'Sale',
          offerDescription: 'Description',
          templateName: 'template',
        },
      });
      const res = createMockResponse();

      await offerController.sendOfferNotification(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('should return 400 if required fields missing', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        body: {
          offerTitle: 'Sale',
          // Missing offerDescription and templateName
        },
      });
      const res = createMockResponse();

      await offerController.sendOfferNotification(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 400 if no storeId available', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', null, {
        body: {
          offerTitle: 'Sale',
          offerDescription: 'Description',
          templateName: 'template',
        },
      });
      const res = createMockResponse();

      await offerController.sendOfferNotification(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should use storeId from body if provided', async () => {
      const { triggerOfferNotification } = require('../../src/services/crm/offerNotificationService');

      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        body: {
          offerTitle: 'Sale',
          offerDescription: 'Description',
          templateName: 'template',
          storeId: 5,
        },
      });
      const res = createMockResponse();

      await offerController.sendOfferNotification(req as any, res as any);

      expect(triggerOfferNotification).toHaveBeenCalledWith(
        expect.objectContaining({ storeId: 5 })
      );
    });

    it('should pass customer filter if provided', async () => {
      const { triggerOfferNotification } = require('../../src/services/crm/offerNotificationService');

      const customerFilter = { cities: ['Mumbai'], hasPurchased: true };
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        body: {
          offerTitle: 'Sale',
          offerDescription: 'Description',
          templateName: 'template',
          customerFilter,
        },
      });
      const res = createMockResponse();

      await offerController.sendOfferNotification(req as any, res as any);

      expect(triggerOfferNotification).toHaveBeenCalledWith(
        expect.objectContaining({ customerFilter })
      );
    });
  });

  describe('scheduleOfferNotificationEndpoint', () => {
    it('should schedule offer notification and return 200', async () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 1);

      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        body: {
          offerTitle: 'Future Sale',
          offerDescription: '50% off next week',
          templateName: 'offer_blast',
          scheduledAt: futureDate.toISOString(),
        },
      });
      const res = createMockResponse();

      await offerController.scheduleOfferNotificationEndpoint(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          campaignId: 2,
          status: 'SCHEDULED',
        })
      );
    });

    it('should return 401 if user not authenticated', async () => {
      const req = createMockRequest({
        body: {
          offerTitle: 'Sale',
          offerDescription: 'Description',
          templateName: 'template',
          scheduledAt: new Date().toISOString(),
        },
      });
      const res = createMockResponse();

      await offerController.scheduleOfferNotificationEndpoint(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('should return 400 if required fields missing', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        body: {
          offerTitle: 'Sale',
          // Missing other required fields
        },
      });
      const res = createMockResponse();

      await offerController.scheduleOfferNotificationEndpoint(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 400 if scheduledAt is in the past', async () => {
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 1);

      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        body: {
          offerTitle: 'Past Sale',
          offerDescription: 'Description',
          templateName: 'template',
          scheduledAt: pastDate.toISOString(),
        },
      });
      const res = createMockResponse();

      await offerController.scheduleOfferNotificationEndpoint(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 400 if no storeId available', async () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 1);

      const req = createAuthenticatedRequest(1, 'ADMIN', null, {
        body: {
          offerTitle: 'Sale',
          offerDescription: 'Description',
          templateName: 'template',
          scheduledAt: futureDate.toISOString(),
        },
      });
      const res = createMockResponse();

      await offerController.scheduleOfferNotificationEndpoint(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });
  });
});
