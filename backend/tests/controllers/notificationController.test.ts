/* eslint-disable @typescript-eslint/no-explicit-any */
import * as notificationController from '../../src/controllers/notificationController';
import {
  createMockRequest,
  createMockResponse,
  createAuthenticatedRequest,
} from '../utils/testHelpers';

// Mock notification service
jest.mock('../../src/services/crm/notificationService', () => ({
  getUserNotifications: jest.fn().mockResolvedValue({
    notifications: [{ id: 1, title: 'Test', isRead: false }],
    total: 1,
  }),
  getUnreadCount: jest.fn().mockResolvedValue(5),
  markAsRead: jest.fn().mockResolvedValue(true),
  markAllAsRead: jest.fn().mockResolvedValue(true),
}));

describe('NotificationController', () => {
  describe('getNotifications', () => {
    it('should return notifications for authenticated user', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        query: { page: '1', limit: '20' },
      });
      const res = createMockResponse();

      await notificationController.getNotifications(req as any, res as any);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ notifications: expect.any(Array) })
      );
    });

    it('should return 401 if user not authenticated', async () => {
      const req = createMockRequest({ query: {} });
      const res = createMockResponse();

      await notificationController.getNotifications(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(401);
    });
  });

  describe('getUnreadCount', () => {
    it('should return unread count for authenticated user', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1);
      const res = createMockResponse();

      await notificationController.getUnreadCount(req as any, res as any);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ unreadCount: 5 })
      );
    });

    it('should return 401 if user not authenticated', async () => {
      const req = createMockRequest({});
      const res = createMockResponse();

      await notificationController.getUnreadCount(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(401);
    });
  });

  describe('markNotificationRead', () => {
    it('should mark notification as read', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        params: { id: '1' },
      });
      const res = createMockResponse();

      await notificationController.markNotificationRead(req as any, res as any);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ success: true })
      );
    });

    it('should return 401 if user not authenticated', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      await notificationController.markNotificationRead(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(401);
    });
  });

  describe('markAllRead', () => {
    it('should mark all notifications as read', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1);
      const res = createMockResponse();

      await notificationController.markAllRead(req as any, res as any);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ success: true })
      );
    });

    it('should return 401 if user not authenticated', async () => {
      const req = createMockRequest({});
      const res = createMockResponse();

      await notificationController.markAllRead(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(401);
    });
  });
});
