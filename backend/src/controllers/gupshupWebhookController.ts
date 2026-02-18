/**
 * GupShup Webhook Controller
 * Handles incoming webhooks from GupShup
 * - Message status updates
 * - Incoming messages (optional)
 */

import type { Request, Response } from 'express';

import { prisma } from '../configs/database';
import type { GupShupWebhookEvent } from '../workers/gupshup/gupshupTypes';

export const handleWebhook = async (req: Request, res: Response): Promise<void> => {
    // GupShup sends callback data in the body
    // Response should be 200 OK
    res.status(200).send('OK');

    try {
        const payload = req.body;
        
        // Check if it's a known event type
        // GupShup structure varies, generally: { type: 'message-event', payload: { ... } }
        // or just flat JSON for some events.
        
        // NOTE: GupShup documentation usually specifies a struct like:
        // { "type": "message-event", "payload": { "id": "...", "type": "...", ... } }
        // Let's assume a standard structure for now.
        
        console.log('GupShup Webhook:', JSON.stringify(payload));
        
        if (payload.type === 'message-event') {
             const event = payload.payload as GupShupWebhookEvent;
             await processStatusUpdate(event);
        } else if (payload.type === 'message') {
            // Incoming message
            // const msg = payload.payload as GupShupIncomingMessage;
            // Handle incoming logic if needed
        }
        
    } catch (error) {
        console.error('GupShup Webhook Error:', error);
    }
};

// No verification endpoint needed for GupShup usually, just a valid URL.
// But if they require GET verification, we can add it. typically they don't.

async function processStatusUpdate(event: GupShupWebhookEvent): Promise<void> {
    const messageId = event.externalId || event.id; // GupShup uses 'id' or 'externalId'
    if (!messageId) return;
    
    // Status mapping
    // GupShup statuses: ENQUEUED, SENT, DELIVERED, READ, FAILED
    const statusMap: Record<string, 'PENDING' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED'> = {
        'ENQUEUED': 'PENDING',
        'SENT': 'SENT',
        'DELIVERED': 'DELIVERED',
        'READ': 'READ',
        'FAILED': 'FAILED'
    };
    
    // Normalize status string (GupShup sends uppercased usually)
    const rawStatus = (event.status || '').toUpperCase();
    
    // GupShup's 'id' maps to our 'messageId' column which we stored when sending.
    // Important: 'externalId' in webhook usually matches the 'messageId' returned by send API.
    
    const log = await prisma.whatsAppMessageLog.findFirst({
        where: { messageId: messageId }
    });
    
    if (!log) {
        console.warn(`Message log not found for GupShup ID: ${messageId}`);
        return;
    }
    
    const newStatus = statusMap[rawStatus] || log.status;
    const timestamp = new Date(event.timestamp || Date.now());
    
    const updateData: any = {
        status: newStatus
    };
    
    if (newStatus === 'DELIVERED') updateData.deliveredAt = timestamp;
    if (newStatus === 'READ') updateData.readAt = timestamp;
    if (newStatus === 'FAILED') {
        updateData.failedAt = timestamp;
        updateData.failureReason = JSON.stringify(event.cause || 'Unknown failure');
    }
    
    await prisma.whatsAppMessageLog.update({
        where: { id: log.id },
        data: updateData
    });
    
    // Update campaign recipient
    if (log.campaignId) {
        await updateCampaignRecipientStatus(log.campaignId, log.customerId, newStatus, timestamp);
        await updateCampaignCounters(log.campaignId, newStatus);
    }
}

async function updateCampaignRecipientStatus(
  campaignId: number,
  customerId: number,
  status: string,
  timestamp: Date
): Promise<void> {
  const updateData: Record<string, unknown> = {};

  switch (status) {
    case 'DELIVERED':
      updateData.deliveryStatus = 'DELIVERED';
      updateData.deliveredAt = timestamp;
      break;
    case 'READ':
      updateData.deliveryStatus = 'READ';
      updateData.readAt = timestamp;
      break;
    case 'FAILED':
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

async function updateCampaignCounters(campaignId: number, status: string): Promise<void> {
  switch (status) {
    case 'DELIVERED':
      await prisma.campaign.update({
        where: { id: campaignId },
        data: { deliveredCount: { increment: 1 } },
      });
      break;
    case 'READ':
      await prisma.campaign.update({
        where: { id: campaignId },
        data: { readCount: { increment: 1 } },
      });
      break;
    case 'FAILED':
      await prisma.campaign.update({
        where: { id: campaignId },
        data: { failedCount: { increment: 1 } },
      });
      break;
  }
}
