/* eslint-disable @typescript-eslint/no-explicit-any */

// Follow-Up Controller Tests
import * as followUpController from '../../src/controllers/followUpController';
import { prismaMock } from '../setup';
import {
  createMockRequest,
  createMockResponse,
  createAuthenticatedRequest,
  sampleUser,
} from '../utils/testHelpers';

// Mock follow-up service
jest.mock('../../src/services/crm/followUpService', () => ({
  createFollowUpService: jest.fn().mockResolvedValue({
    id: 1,
    customerId: 1,
    status: 'PENDING',
  }),
}));

describe('FollowUpController', () => {
  describe('createFollowUp', () => {
    it('should create follow-up and return 201', async () => {
      const req = createAuthenticatedRequest(1, 'STAFF', 1, {
        body: {
          customerId: 1,
          followUpDate: new Date().toISOString(),
          note: 'Test follow-up',
        },
      });
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue({
        ...sampleUser(),
        storeId: 1,
      } as any);

      await followUpController.createFollowUp(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(201);
    });

    it('should return 400 if user has no store', async () => {
      const req = createAuthenticatedRequest(1, 'STAFF', null, {
        body: { customerId: 1 },
      });
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue({
        ...sampleUser(),
        storeId: null,
      } as any);

      await followUpController.createFollowUp(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  describe('listFollowUps', () => {
    it('should return follow-ups list', async () => {
      const req = createAuthenticatedRequest(1, 'STAFF', 1, {
        query: {},
      });
      const res = createMockResponse();

      prismaMock.followUp.findMany.mockResolvedValue([
        { id: 1, status: 'PENDING', customer: {} },
      ] as any);

      await followUpController.listFollowUps(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('markFollowUpDone', () => {
    it('should mark follow-up as done', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.followUp.findUnique.mockResolvedValue({
        id: 1,
        customerId: 1,
      } as any);
      prismaMock.$transaction.mockResolvedValue([{}, {}] as any);

      await followUpController.markFollowUpDone(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 404 if follow-up not found', async () => {
      const req = createMockRequest({ params: { id: '999' } });
      const res = createMockResponse();

      prismaMock.followUp.findUnique.mockResolvedValue(null);

      await followUpController.markFollowUpDone(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('rescheduleFollowUp', () => {
    it('should reschedule follow-up', async () => {
      const req = createMockRequest({
        params: { id: '1' },
        body: { followUpDate: new Date().toISOString(), note: 'Rescheduled' },
      });
      const res = createMockResponse();

      prismaMock.followUp.findUnique.mockResolvedValue({ id: 1 } as any);
      prismaMock.followUp.update.mockResolvedValue({ id: 1 } as any);

      await followUpController.rescheduleFollowUp(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('getTodayFollowUps', () => {
    it('should return today follow-ups', async () => {
      const req = createAuthenticatedRequest(1, 'STAFF', 1);
      const res = createMockResponse();

      prismaMock.followUp.findMany.mockResolvedValue([
        { id: 1, status: 'PENDING' },
      ] as any);

      await followUpController.getTodayFollowUps(req as any, res as any);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ followUps: expect.any(Array) })
      );
    });

    it('should return 400 if no store', async () => {
      const req = createAuthenticatedRequest(1, 'STAFF', null);
      const res = createMockResponse();

      await followUpController.getTodayFollowUps(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  describe('getOverdueFollowUps', () => {
    it('should return overdue follow-ups', async () => {
      const req = createAuthenticatedRequest(1, 'STAFF', 1);
      const res = createMockResponse();

      prismaMock.followUp.findMany.mockResolvedValue([
        { id: 1, status: 'PENDING' },
      ] as any);

      await followUpController.getOverdueFollowUps(req as any, res as any);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ followUps: expect.any(Array) })
      );
    });
  });

  describe('getFollowUpSummary', () => {
    it('should return follow-up summary', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1);
      const res = createMockResponse();

      prismaMock.followUp.count
        .mockResolvedValueOnce(10) // pending
        .mockResolvedValueOnce(5) // missed
        .mockResolvedValueOnce(20); // completed

      await followUpController.getFollowUpSummary(req as any, res as any);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          pending: 10,
          missed: 5,
          completed: 20,
        })
      );
    });
  });
});
