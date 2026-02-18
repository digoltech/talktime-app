/**
 * Offer Notification Routes
 * API endpoints for triggering WhatsApp notifications for offers
 */

import { Router } from 'express';

import {
  sendOfferNotification,
  scheduleOfferNotificationEndpoint,
} from '../controllers/offerNotificationController';
import { authenticate, authorize } from '../middlewares/auth';

const router = Router();

// All routes require authentication
router.use(authenticate, authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']));

// Send immediate offer notification
router.post('/send', sendOfferNotification);

// Schedule offer notification for future delivery
router.post('/schedule', scheduleOfferNotificationEndpoint);

export default router;
