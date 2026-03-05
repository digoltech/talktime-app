import type { Request, Response } from 'express';

import * as notificationService from '../services/crm/notificationService';
import { successResponse, unauthorizedResponse } from '../utils/apiResponse';

export const getNotifications = async (req: Request, res: Response) => {
  const userId = req.user?.id;

  if (!userId) {
    unauthorizedResponse(res, 'User not authenticated');
    return;
  }

  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 20);

  const data = await notificationService.getUserNotifications(userId, page, limit);

  successResponse(res, data, 'Notifications retrieved successfully');
};

export const getUnreadCount = async (req: Request, res: Response) => {
  const userId = req.user?.id;

  if (!userId) {
    unauthorizedResponse(res, 'User not authenticated');
    return;
  }

  const count = await notificationService.getUnreadCount(userId);

  successResponse(res, { unreadCount: count }, 'Unread count retrieved');
};

export const markNotificationRead = async (req: Request, res: Response) => {
  const userId = req.user?.id;
  const id = Number(req.params.id);

  if (!userId) {
    unauthorizedResponse(res, 'User not authenticated');
    return;
  }

  await notificationService.markAsRead(userId, id);

  successResponse(res, { id }, 'Notification marked as read');
};

export const markAllRead = async (req: Request, res: Response) => {
  const userId = req.user?.id;

  if (!userId) {
    unauthorizedResponse(res, 'User not authenticated');
    return;
  }

  await notificationService.markAllAsRead(userId);

  successResponse(res, null, 'All notifications marked as read');
};

export const registerDevice = async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    unauthorizedResponse(res, 'User not authenticated');
    return;
  }

  const token = String(req.body?.token || '').trim();
  const platform = String(req.body?.platform || '').trim().toLowerCase();
  if (!token || !platform) {
    res.status(400).json({ success: false, message: 'token and platform are required' });
    return;
  }

  await notificationService.registerUserDevice(userId, token, platform);
  successResponse(res, { token }, 'Device registered');
};

export const unregisterDevice = async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    unauthorizedResponse(res, 'User not authenticated');
    return;
  }

  const token = String(req.body?.token || '').trim();
  if (!token) {
    res.status(400).json({ success: false, message: 'token is required' });
    return;
  }

  await notificationService.unregisterUserDevice(userId, token);
  successResponse(res, { token }, 'Device unregistered');
};
