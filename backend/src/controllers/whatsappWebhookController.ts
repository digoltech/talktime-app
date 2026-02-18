/**
 * WhatsApp Webhook Controller
 * Handles incoming webhooks from Meta WhatsApp Cloud API
 * - Webhook verification (GET)
 * - Message status updates (POST)
 */

import type { Request, Response } from 'express';

import { prisma } from '../configs/database';
import { verifyWebhookSignature } from '../utils/encryption';
import type {
  WhatsAppWebhookEvent,
  MessageStatus,
} from '../workers/whatsapp/whatsappTypes';

/**
 * Webhook verification endpoint
 * Meta sends a GET request to verify the webhook URL
 */
export const verifyWebhook = async (req: Request, res: Response): Promise<void> => {
  try {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    const verifyToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;

    if (mode === 'subscribe' && token === verifyToken) {
      console.info('✅ WhatsApp webhook verified');
      res.status(200).send(challenge);
    } else {
      console.warn('❌ WhatsApp webhook verification failed');
      res.status(403).send('Verification failed');
    }
  } catch (error) {
    console.error('Webhook verification error:', error);
    res.status(500).send('Server error');
  }
};

/**
 * Webhook handler for incoming messages and status updates
 * Meta sends POST requests with message events
 */
export const handleWebhook = async (req: Request, res: Response): Promise<void> => {
  try {
    // Always respond immediately with 200 OK
    // Meta expects quick responses and will retry on failure
    res.status(200).send('EVENT_RECEIVED');

    // Verify signature (optional but recommended for security)
    const signature = req.headers['x-hub-signature-256'] as string | undefined;
    const appSecret = process.env.WHATSAPP_APP_SECRET;

    if (appSecret && signature) {
      const rawBody = JSON.stringify(req.body);
      const isValid = verifyWebhookSignature(rawBody, signature, appSecret);

      if (!isValid) {
        console.warn('❌ Invalid webhook signature');
        return;
      }
    }

    const event = req.body as WhatsAppWebhookEvent;

    // Process the webhook event asynchronously
    processWebhookEvent(event).catch((err) => {
      console.error('Error processing webhook event:', err);
    });
  } catch (error) {
    console.error('Webhook handler error:', error);
    // Still return 200 to prevent Meta retries
    if (!res.headersSent) {
      res.status(200).send('EVENT_RECEIVED');
    }
  }
};

/**
 * Process webhook event asynchronously
 */
async function processWebhookEvent(event: WhatsAppWebhookEvent): Promise<void> {
  if (event.object !== 'whatsapp_business_account') {
    return;
  }

  for (const entry of event.entry) {
    for (const change of entry.changes) {
      if (change.field !== 'messages') {
        continue;
      }

      const value = change.value;

      // Handle message status updates
      if (value.statuses && value.statuses.length > 0) {
        for (const status of value.statuses) {
          await processStatusUpdate(status);
        }
      }

      // Handle incoming messages (optional - for future use)
      // This could be used for two-way conversations
      if (value.messages && value.messages.length > 0) {
        console.info(`📥 Incoming WhatsApp message from ${value.messages[0].from}`);
        // Could create a support ticket, log the message, etc.
      }
    }
  }
}

/**
 * Process a single message status update
 */
async function processStatusUpdate(status: MessageStatus): Promise<void> {
  const messageId = status.id;
  const deliveryStatus = status.status;
  const timestamp = new Date(parseInt(status.timestamp) * 1000);

  console.info(`📊 WhatsApp status update: ${messageId} -> ${deliveryStatus}`);

  try {
    // Find the message log by Meta's message ID
    const log = await prisma.whatsAppMessageLog.findUnique({
      where: { messageId },
      select: {
        id: true,
        campaignId: true,
        customerId: true,
        status: true,
      },
    });

    if (!log) {
      // Message might have been sent from a different source
      console.warn(`Message log not found for messageId: ${messageId}`);
      return;
    }

    // Map Meta status to our status
    const statusMap: Record<string, 'PENDING' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED'> = {
      sent: 'SENT',
      delivered: 'DELIVERED',
      read: 'READ',
      failed: 'FAILED',
    };

    // Safe property access to avoid object injection
    const newStatus = Object.hasOwn(statusMap, deliveryStatus)
      ? statusMap[deliveryStatus as keyof typeof statusMap]
      : log.status;

    // Update WhatsAppMessageLog
    const updateData: Record<string, unknown> = {
      status: newStatus,
    };

    switch (deliveryStatus) {
      case 'delivered':
        updateData.deliveredAt = timestamp;
        break;
      case 'read':
        updateData.readAt = timestamp;
        break;
      case 'failed':
        updateData.failedAt = timestamp;
        if (status.errors && status.errors.length > 0) {
          updateData.failureReason = `${status.errors[0].code}: ${status.errors[0].message}`;
        }
        break;
    }

    await prisma.whatsAppMessageLog.update({
      where: { id: log.id },
      data: updateData,
    });

    // Update CampaignRecipient if this is part of a campaign
    if (log.campaignId) {
      await updateCampaignRecipientStatus(log.campaignId, log.customerId, deliveryStatus, timestamp);
      await updateCampaignCounters(log.campaignId, deliveryStatus);
    }

    console.info(`✅ Updated status for message ${messageId}: ${deliveryStatus}`);
  } catch (error) {
    console.error(`Failed to process status update for ${messageId}:`, error);
  }
}

/**
 * Update campaign recipient status
 */
async function updateCampaignRecipientStatus(
  campaignId: number,
  customerId: number,
  status: string,
  timestamp: Date
): Promise<void> {
  const updateData: Record<string, unknown> = {};

  switch (status) {
    case 'delivered':
      updateData.deliveryStatus = 'DELIVERED';
      updateData.deliveredAt = timestamp;
      break;
    case 'read':
      updateData.deliveryStatus = 'READ';
      updateData.readAt = timestamp;
      break;
    case 'failed':
      updateData.deliveryStatus = 'FAILED';
      updateData.status = 'FAILED';
      break;
  }

  if (Object.keys(updateData).length > 0) {
    await prisma.campaignRecipient.updateMany({
      where: {
        campaignId,
        customerId,
      },
      data: updateData,
    });
  }
}

/**
 * Update campaign counters based on status
 */
async function updateCampaignCounters(campaignId: number, status: string): Promise<void> {
  // Use explicit field mapping to avoid object injection
  switch (status) {
    case 'delivered':
      await prisma.campaign.update({
        where: { id: campaignId },
        data: { deliveredCount: { increment: 1 } },
      });
      break;
    case 'read':
      await prisma.campaign.update({
        where: { id: campaignId },
        data: { readCount: { increment: 1 } },
      });
      break;
    case 'failed':
      await prisma.campaign.update({
        where: { id: campaignId },
        data: { failedCount: { increment: 1 } },
      });
      break;
  }
}
