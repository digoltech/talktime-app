/* eslint-disable @typescript-eslint/no-explicit-any */
// Activity Controller Tests
import * as activityController from '../../src/controllers/activityController';
import {
  createMockRequest,
  createMockResponse,
  createAuthenticatedRequest,
} from '../utils/testHelpers';

// Mock activity service
jest.mock('../../src/services/crm/activityService', () => ({
  createActivityService: jest.fn().mockResolvedValue({
    id: 1,
    customerId: 1,
    activityType: 'PURCHASE',
  }),
  getCustomerActivitiesService: jest.fn().mockResolvedValue({
    activities: [{ id: 1, activityType: 'PURCHASE' }],
    total: 1,
  }),
  getRecentActivitiesService: jest.fn().mockResolvedValue({
    activities: [{ id: 1, activityType: 'PURCHASE' }],
    total: 1,
  }),
  getActivityTypesService: jest.fn().mockResolvedValue([
    'PURCHASE',
    'LEAD_CREATED',
    'FOLLOW_UP_DONE',
  ]),
}));

describe('ActivityController', () => {
  describe('createActivity', () => {
    it('should create activity and return 201', async () => {
      const req = createMockRequest({
        body: {
          customerId: 1,
          activityType: 'PURCHASE',
          entity: 'Sale',
          entityId: 1,
          description: 'Test activity',
        },
      });
      const res = createMockResponse();

      await activityController.createActivity(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Activity created successfully' })
      );
    });

    it('should return 400 if required fields missing', async () => {
      const req = createMockRequest({
        body: { description: 'No customer or type' },
      });
      const res = createMockResponse();

      await activityController.createActivity(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  describe('getCustomerActivities', () => {
    it('should return customer activities with 200', async () => {
      const req = createMockRequest({
        params: { customerId: '1' },
        query: { page: '1', limit: '20' },
      });
      const res = createMockResponse();

      await activityController.getCustomerActivities(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ activities: expect.any(Array) })
      );
    });

    it('should return 400 if customerId is invalid', async () => {
      const req = createMockRequest({
        params: { customerId: 'invalid' },
        query: {},
      });
      const res = createMockResponse();

      await activityController.getCustomerActivities(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  describe('getRecentActivities', () => {
    it('should return recent activities with 200', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        query: { page: '1', limit: '20' },
      });
      const res = createMockResponse();

      await activityController.getRecentActivities(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Recent activities retrieved successfully',
        })
      );
    });
  });

  describe('getActivityTypes', () => {
    it('should return activity types with 200', async () => {
      const req = createMockRequest({});
      const res = createMockResponse();

      await activityController.getActivityTypes(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ types: expect.any(Array) })
      );
    });
  });
});
