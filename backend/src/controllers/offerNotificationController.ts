/**
 * Offer Notification Controller
 * API endpoints for triggering WhatsApp notifications for offers
 */

import type { Request, Response } from 'express';

import type { CustomerFilter } from '../services/crm/customerFilterService';
import {
  triggerOfferNotification,
  scheduleOfferNotification,
} from '../services/crm/offerNotificationService';
import {
  successResponse,
  errorResponse,
  badRequestResponse,
  unauthorizedResponse,
} from '../utils/apiResponse';

/**
 * Send immediate offer notification via WhatsApp
 */
export const sendOfferNotification = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const storeId = req.user?.storeId;

    if (!userId) {
      unauthorizedResponse(res, 'User not authenticated');
      return;
    }

    const {
      offerTitle,
      offerDescription,
      offerLink,
      mediaUrl,
      templateName,
      customerFilter,
    } = req.body as {
      offerTitle: string;
      offerDescription: string;
      offerLink?: string;
      mediaUrl?: string;
      templateName: string;
      customerFilter?: CustomerFilter;
    };

    if (!offerTitle || !offerDescription || !templateName) {
      badRequestResponse(res, 'offerTitle, offerDescription, and templateName are required');
      return;
    }

    const effectiveStoreId = req.body.storeId ?? storeId;
    if (!effectiveStoreId) {
      badRequestResponse(res, 'storeId is required');
      return;
    }

    const result = await triggerOfferNotification({
      offerTitle,
      offerDescription,
      offerLink,
      mediaUrl,
      storeId: effectiveStoreId,
      createdById: userId,
      templateName,
      customerFilter,
    });

    successResponse(
      res,
      {
        campaignId: result.campaignId,
        recipientCount: result.recipientCount,
        queuedCount: result.queuedCount,
        status: 'SENDING',
      },
      `Offer notification campaign created with ${result.queuedCount} messages queued`
    );
  } catch (error) {
    errorResponse(res, 'Failed to send offer notification', 500, 'INTERNAL_ERROR', error as Error);
  }
};

/**
 * Schedule offer notification for future delivery
 */
export const scheduleOfferNotificationEndpoint = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const storeId = req.user?.storeId;

    if (!userId) {
      unauthorizedResponse(res, 'User not authenticated');
      return;
    }

    const {
      offerTitle,
      offerDescription,
      offerLink,
      mediaUrl,
      templateName,
      scheduledAt,
      customerFilter,
    } = req.body as {
      offerTitle: string;
      offerDescription: string;
      offerLink?: string;
      mediaUrl?: string;
      templateName: string;
      scheduledAt: string;
      customerFilter?: CustomerFilter;
    };

    if (!offerTitle || !offerDescription || !templateName || !scheduledAt) {
      badRequestResponse(res, 'offerTitle, offerDescription, templateName, and scheduledAt are required');
      return;
    }

    const scheduledDate = new Date(scheduledAt);
    if (scheduledDate <= new Date()) {
      badRequestResponse(res, 'scheduledAt must be in the future');
      return;
    }

    const effectiveStoreId = req.body.storeId ?? storeId;
    if (!effectiveStoreId) {
      badRequestResponse(res, 'storeId is required');
      return;
    }

    const result = await scheduleOfferNotification({
      offerTitle,
      offerDescription,
      offerLink,
      mediaUrl,
      storeId: effectiveStoreId,
      createdById: userId,
      templateName,
      scheduledAt: scheduledDate,
      customerFilter,
    });

    successResponse(
      res,
      {
        campaignId: result.campaignId,
        scheduledAt: result.scheduledAt,
        status: 'SCHEDULED',
      },
      `Offer notification scheduled for ${result.scheduledAt.toISOString()}`
    );
  } catch (error) {
    errorResponse(res, 'Failed to schedule offer notification', 500, 'INTERNAL_ERROR', error as Error);
  }
};
