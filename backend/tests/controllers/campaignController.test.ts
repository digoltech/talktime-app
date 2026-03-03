/* eslint-disable @typescript-eslint/no-explicit-any */
// Campaign Controller Tests
import { jest } from '@jest/globals';

import * as campaignController from '@src/controllers/campaignController';
import { prismaMock } from '../setup';
import {
  createMockRequest,
  createMockResponse,
  createAuthenticatedRequest,
  sampleCampaign,
} from '../utils/testHelpers';

// Mock campaign service
jest.mock('@src/services/crm/campaignService', () => ({
  createCampaignService: jest.fn(async () => ({
    id: 1,
    title: 'Test Campaign',
    message: 'Test message',
  })),
  listCampaignsService: jest.fn(async () => ({
    campaigns: [{ id: 1, title: 'Campaign 1' }],
    total: 1,
    page: 1,
    limit: 15,
  })),
  getCampaignByIdService: jest.fn(async () => ({
    id: 1,
    title: 'Test Campaign',
    recipients: [{ id: 1, status: 'SENT' }],
  })),
  addRecipientsService: jest.fn(async () => ({ added: 5 })),
  sendCampaignService: jest.fn(async () => ({ sentCount: 10 })),
  deleteCampaignService: jest.fn(async () => true),
}));

// Mock customer filter service
jest.mock('@src/services/crm/customerFilterService', () => ({
  filterCustomers: jest.fn(async () => ({
    customers: [
      { id: 1, name: 'Customer 1', phoneNumber: '9876543210', role: 'CUSTOMER', tags: [] },
      { id: 2, name: 'Customer 2', phoneNumber: '9876543211', role: 'CUSTOMER', tags: [] },
    ],
    totalCount: 2,
    filter: {},
  })),
  previewFilterCount: jest.fn(async () => ({
    count: 50,
    filter: { cities: ['Mumbai'] },
  })),
  getFilterOptions: jest.fn(async () => ({
    cities: ['Mumbai', 'Delhi'],
    states: ['Maharashtra', 'Delhi'],
    districts: [],
    tags: ['VIP', 'New'],
    leadStatuses: ['NEW', 'CONTACTED'],
  })),
  addFilteredCustomersToCampaign: jest.fn(async () => ({
    added: 45,
    skipped: 5,
  })),
}));

// Mock WhatsApp queue dispatcher
jest.mock('@src/workers/gupshup/gupshupDispatcher', () => ({
  queueCampaignMessages: jest.fn(async () => 50),
}));

jest.mock('@src/services/whatsappSimulatorService', () => ({
  processPendingMessages: jest.fn(async () => ({
    total: 50,
    sent: 50,
    failed: 0,
    errors: [],
  })),
}));

describe('CampaignController', () => {
  describe('createCampaign', () => {
    it('should create campaign and return 201', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        body: {
          title: 'New Campaign',
          message: 'Campaign message',
        },
      });
      const res = createMockResponse();

      await campaignController.createCampaign(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Campaign created successfully' })
      );
    });

    it('should return 401 if user not authenticated', async () => {
      const req = createMockRequest({
        body: { title: 'Test', message: 'Test' },
      });
      const res = createMockResponse();

      await campaignController.createCampaign(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(401);
    });
  });

  describe('getCampaigns', () => {
    it('should return paginated campaigns list', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        query: { page: '1', limit: '15' },
      });
      const res = createMockResponse();

      await campaignController.getCampaigns(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ campaigns: expect.any(Array) })
      );
    });
  });

  describe('getCampaignById', () => {
    it('should return campaign with stats', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      await campaignController.getCampaignById(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          campaign: expect.any(Object),
          stats: expect.any(Object),
        })
      );
    });
  });

  describe('addRecipientsToCampaign', () => {
    it('should add recipients and return 200', async () => {
      const req = createMockRequest({
        params: { id: '1' },
        body: { customerIds: [1, 2, 3] },
      });
      const res = createMockResponse();

      prismaMock.campaign.findUnique.mockResolvedValue(sampleCampaign() as any);

      await campaignController.addRecipientsToCampaign(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 400 if customerIds is empty', async () => {
      const req = createMockRequest({
        params: { id: '1' },
        body: { customerIds: [] },
      });
      const res = createMockResponse();

      await campaignController.addRecipientsToCampaign(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 404 if campaign not found', async () => {
      const req = createMockRequest({
        params: { id: '999' },
        body: { customerIds: [1, 2] },
      });
      const res = createMockResponse();

      prismaMock.campaign.findUnique.mockResolvedValue(null);

      await campaignController.addRecipientsToCampaign(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('sendCampaign', () => {
    it('should send campaign and return 200', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        params: { id: '1' },
      });
      const res = createMockResponse();

      await campaignController.sendCampaign(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 401 if user not authenticated', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      await campaignController.sendCampaign(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(401);
    });
  });

  describe('deleteCampaign', () => {
    it('should delete campaign and return 200', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.campaign.findUnique.mockResolvedValue(sampleCampaign() as any);

      await campaignController.deleteCampaign(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 404 if campaign not found', async () => {
      const req = createMockRequest({ params: { id: '999' } });
      const res = createMockResponse();

      prismaMock.campaign.findUnique.mockResolvedValue(null);

      await campaignController.deleteCampaign(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  // New filter-based campaign tests
  describe('addFilteredRecipients', () => {
    it('should add filtered recipients to campaign', async () => {
      const req = createMockRequest({
        params: { id: '1' },
        body: {
          filter: { cities: ['Mumbai'] },
        },
      });
      const res = createMockResponse();

      prismaMock.campaign.findUnique.mockResolvedValue(sampleCampaign({ status: 'DRAFT' }) as any);

      await campaignController.addFilteredRecipients(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          added: 45,
          skipped: 5,
        })
      );
    });

    it('should return 404 if campaign not found', async () => {
      const req = createMockRequest({
        params: { id: '999' },
        body: { filter: {} },
      });
      const res = createMockResponse();

      prismaMock.campaign.findUnique.mockResolvedValue(null);

      await campaignController.addFilteredRecipients(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should return 400 if campaign is not in DRAFT status', async () => {
      const req = createMockRequest({
        params: { id: '1' },
        body: { filter: {} },
      });
      const res = createMockResponse();

      prismaMock.campaign.findUnique.mockResolvedValue(sampleCampaign({ status: 'SENDING' }) as any);

      await campaignController.addFilteredRecipients(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  describe('previewFilter', () => {
    it('should return filter preview with customer count', async () => {
      const req = createMockRequest({
        body: { cities: ['Mumbai'] },
        query: { page: '1', limit: '20' },
      });
      const res = createMockResponse();

      await campaignController.previewFilter(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('getFilterOptions', () => {
    it('should return filter options', async () => {
      const req = createMockRequest({});
      const res = createMockResponse();

      await campaignController.getFilterOptions(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          cities: expect.any(Array),
          states: expect.any(Array),
        })
      );
    });
  });

  describe('sendCampaignViaWhatsApp', () => {
    it('should queue campaign for WhatsApp sending', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        params: { id: '1' },
      });
      const res = createMockResponse();

      prismaMock.campaign.findUnique.mockResolvedValue({
        ...sampleCampaign(),
        messageTemplate: { whatsappTemplateName: 'test_template' },
        recipients: [{ customerId: 1 }, { customerId: 2 }],
      } as any);

      await campaignController.sendCampaignViaWhatsApp(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          queuedCount: 50,
          status: 'SENDING',
        })
      );
    });

    it('should return 401 if user not authenticated', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      await campaignController.sendCampaignViaWhatsApp(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('should return 404 if campaign not found', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        params: { id: '999' },
      });
      const res = createMockResponse();

      prismaMock.campaign.findUnique.mockResolvedValue(null);

      await campaignController.sendCampaignViaWhatsApp(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should return 400 if campaign has no recipients', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        params: { id: '1' },
      });
      const res = createMockResponse();

      prismaMock.campaign.findUnique.mockResolvedValue({
        ...sampleCampaign(),
        messageTemplate: { whatsappTemplateName: 'test_template' },
        recipients: [],
      } as any);

      await campaignController.sendCampaignViaWhatsApp(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 400 if campaign has no template', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        params: { id: '1' },
      });
      const res = createMockResponse();

      prismaMock.campaign.findUnique.mockResolvedValue({
        ...sampleCampaign({ whatsappTemplateName: null }),
        messageTemplate: null,
        recipients: [{ customerId: 1 }],
      } as any);

      await campaignController.sendCampaignViaWhatsApp(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 400 if campaign is already sending', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        params: { id: '1' },
      });
      const res = createMockResponse();

      prismaMock.campaign.findUnique.mockResolvedValue({
        ...sampleCampaign({ status: 'SENDING' }),
        messageTemplate: { whatsappTemplateName: 'test_template' },
        recipients: [{ customerId: 1 }],
      } as any);

      await campaignController.sendCampaignViaWhatsApp(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });
  });
});
