/* eslint-disable @typescript-eslint/no-explicit-any */
// Lead Controller Tests
import { jest } from '@jest/globals';
import * as leadController from '../../src/controllers/leadController';
import { prismaMock } from '../setup';
import {
  createMockRequest,
  createMockResponse,
  createAuthenticatedRequest,
  sampleUser,
} from '../utils/testHelpers';

// Mock lead service
jest.mock('../src/services/crm/leadService', () => ({
  createLeadService: jest.fn<any>().mockResolvedValue({
    id: 1,
    customerId: 1,
    status: 'NEW',
  }),
  listLeadsService: jest.fn<any>().mockResolvedValue({
    leads: [{ id: 1, status: 'NEW' }],
    total: 1,
  }),
}));

// Mock follow-up service  
jest.mock('../src/services/crm/followUpService', () => ({
  createAutoFollowUp: jest.fn<any>().mockResolvedValue({ id: 1 }),
}));

describe('LeadController', () => {
  describe('createLead', () => {
    it('should create lead and return 201', async () => {
      const req = createAuthenticatedRequest(1, 'STAFF', 1, {
        body: {
          customerId: 1,
          inventoryType: 'NEW_PHONE',
          inventoryId: 1,
        },
      });
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue({
        ...sampleUser(),
        storeId: 1,
      } as any);

      await leadController.createLead(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(201);
    });

    it('should create lead with preferred payment method', async () => {
      const req = createAuthenticatedRequest(1, 'STAFF', 1, {
        body: {
          customerId: 1,
          preferredPaymentMethod: 'CREDIT_CARD',
        },
      });
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue({
        ...sampleUser(),
        storeId: 1,
      } as any);

      await leadController.createLead(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(201);
    });

    it('should return 401 if user not authenticated', async () => {
      const req = createMockRequest({ body: {} });
      const res = createMockResponse();

      await leadController.createLead(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(401);
    });
  });

  describe('listLeads', () => {
    it('should return paginated leads', async () => {
      const req = createMockRequest({
        query: { page: '1', limit: '15' },
      });
      const res = createMockResponse();

      await leadController.listLeads(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should pass preferred payment method filter', async () => {
      const req = createMockRequest({
        query: { preferredPaymentMethod: 'DEBIT_CARD' },
      });
      const res = createMockResponse();

      await leadController.listLeads(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('getLeadById', () => {
    it('should return lead by id', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.lead.findUnique.mockResolvedValue({
        id: 1,
        customerId: 1,
        customer: {},
        followUps: [],
      } as any);

      await leadController.getLeadById(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 404 if lead not found', async () => {
      const req = createMockRequest({ params: { id: '999' } });
      const res = createMockResponse();

      prismaMock.lead.findUnique.mockResolvedValue(null);

      await leadController.getLeadById(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('updateLeadStatus', () => {
    it('should update lead status', async () => {
      const req = createAuthenticatedRequest(1, 'STAFF', 1, {
        params: { id: '1' },
        body: { status: 'INTERESTED' },
      });
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue(sampleUser() as any);
      prismaMock.lead.update.mockResolvedValue({
        id: 1,
        customerId: 1,
        status: 'INTERESTED',
      } as any);
      prismaMock.customerActivity.create.mockResolvedValue({} as any);

      await leadController.updateLeadStatus(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('deleteLead', () => {
    it('should delete lead and return 200', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.lead.delete.mockResolvedValue({ id: 1 } as any);

      await leadController.deleteLead(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });
});
