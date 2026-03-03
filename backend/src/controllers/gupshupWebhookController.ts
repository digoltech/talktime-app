/**
 * GupShup Webhook Controller
 * Handles incoming webhooks from GupShup
 * - Message status updates
 * - Incoming messages (optional)
 */

import type { Request, Response } from 'express';

import { applyDeliveryStatusByMessageId } from '../services/whatsappStatusService';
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
    const messageId = event.externalId || (event as GupShupWebhookEvent & { id?: string }).id;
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
    
    const newStatus = statusMap[rawStatus];
    const timestamp = new Date(event.timestamp || Date.now());

    if (!newStatus || newStatus === 'PENDING') {
        return;
    }

    const applied = await applyDeliveryStatusByMessageId(
      messageId,
      newStatus,
      timestamp,
      event.cause ? JSON.stringify(event.cause) : undefined
    );

    if (!applied) {
        console.warn(`Message log not found for GupShup ID: ${messageId}`);
    }
}
