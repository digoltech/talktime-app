/**
 * WhatsApp Webhook Routes
 * Public routes for Meta WhatsApp Cloud API webhooks
 * 
 * Note: These routes do NOT require authentication because
 * Meta needs to call them directly. Security is handled via
 * verify token and signature verification.
 */

import express, { Router } from 'express';

import {
  handleWebhook,
} from '../controllers/gupshupWebhookController';

const router = Router();

// Use raw body parser not strictly needed for GupShup if not verifying sig similarly,
// but express.json() is good.
router.use(express.json({ limit: '1mb' }));

// GupShup usually doesn't need GET verification, but if mapped to same URL, 
// we can remove or leave a dummy one.
// router.get('/', verifyWebhook); // Removed as GupShup doesn't use this.

// Webhook handler (GupShup sends POST)
router.post('/', handleWebhook);

export default router;
