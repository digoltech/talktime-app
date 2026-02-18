/**
 * GupShup Message Dispatcher
 * Fetches pending messages and dispatches them via GupShup WhatsApp API
 * Replaces whatsappDispatcher.ts
 */

import { prisma } from '../../configs/database';
import { decrypt } from '../../utils/encryption';

import { createGupShupClient } from './gupshupClient';
import type { GupShupConfig, QueuedMessage, BatchSendResult } from './gupshupTypes';

const BATCH_SIZE = 50;
const MAX_RETRY_COUNT = 3;

/**
 * Get decrypted GupShup configuration for a store
 * RE-PURPOSING EXISTING COLUMNS:
 * whatsappAccessToken -> apiKey
 * whatsappPhoneNumberId -> sourceNumber
 * whatsappBusinessAccId -> appName (optional)
 */
async function getStoreConfig(storeId: number): Promise<GupShupConfig | null> {
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: {
      id: true,
      name: true,
      whatsappPhoneNumberId: true,
      whatsappBusinessAccId: true,
      whatsappAccessToken: true,
    },
  });

  if (
    !store ||
    !store.whatsappPhoneNumberId ||
    !store.whatsappAccessToken
  ) {
    return null;
  }

  try {
    const decryptedToken = decrypt(store.whatsappAccessToken);
    return {
      storeId: store.id,
      apiKey: decryptedToken,
      sourceNumber: store.whatsappPhoneNumberId,
      appName: store.whatsappBusinessAccId || undefined,
    };
  } catch (error) {
    console.error(`Failed to decrypt WhatsApp token for store ${storeId}:`, error);
    return null;
  }
}

/**
 * Fetch pending messages from WhatsAppMessageLog
 */
async function fetchPendingMessages(): Promise<QueuedMessage[]> {
  const messages = await prisma.whatsAppMessageLog.findMany({
    where: {
      status: 'PENDING',
      retryCount: { lt: MAX_RETRY_COUNT },
      isActive: true,
    },
    take: BATCH_SIZE,
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      campaignId: true,
      customerId: true,
      storeId: true,
      phoneNumber: true,
      templateName: true,
      messageContent: true,
      mediaUrl: true,
      retryCount: true,
      createdAt: true,
    },
  });

  return messages.map((m) => ({
    logId: m.id,
    campaignId: m.campaignId ?? undefined,
    customerId: m.customerId,
    storeId: m.storeId ?? 0,
    phoneNumber: m.phoneNumber,
    templateName: m.templateName ?? '',
    messageContent: m.messageContent ?? undefined,
    mediaUrl: m.mediaUrl ?? undefined,
    retryCount: m.retryCount,
    createdAt: m.createdAt,
  }));
}

/**
 * Update message status after send attempt
 */
async function updateMessageStatus(
  logId: number,
  success: boolean,
  messageId?: string,
  errorMessage?: string
): Promise<void> {
  const now = new Date();

  if (success) {
    await prisma.whatsAppMessageLog.update({
      where: { id: logId },
      data: {
        status: 'SENT',
        messageId,
        sentAt: now,
        failureReason: null,
      },
    });
  } else {
    // Check retry count
    const log = await prisma.whatsAppMessageLog.findUnique({
      where: { id: logId },
      select: { retryCount: true },
    });

    const newRetryCount = (log?.retryCount ?? 0) + 1;
    const isFinalFailure = newRetryCount >= MAX_RETRY_COUNT;

    await prisma.whatsAppMessageLog.update({
      where: { id: logId },
      data: {
        status: isFinalFailure ? 'FAILED' : 'PENDING',
        retryCount: newRetryCount,
        lastRetryAt: now,
        failedAt: isFinalFailure ? now : undefined,
        failureReason: errorMessage?.slice(0, 500),
      },
    });
  }
}

/**
 * Update campaign recipient status
 */
async function updateCampaignRecipient(
  campaignId: number,
  customerId: number,
  success: boolean,
  messageId?: string,
  errorMessage?: string
): Promise<void> {
  try {
    await prisma.campaignRecipient.updateMany({
      where: {
        campaignId,
        customerId,
      },
      data: {
        status: success ? 'SENT' : 'FAILED',
        deliveryStatus: success ? 'SENT' : 'FAILED',
        whatsappMessageId: messageId,
        sentAt: success ? new Date() : undefined,
        failureReason: errorMessage?.slice(0, 300),
      },
    });
  } catch (error) {
    console.error(`Failed to update campaign recipient:`, error);
  }
}

/**
 * Update campaign counters
 */
async function updateCampaignCounters(
  campaignId: number,
  sentCount: number,
  failedCount: number
): Promise<void> {
  try {
    await prisma.campaign.update({
      where: { id: campaignId },
      data: {
        sentToCount: { increment: sentCount },
        failedCount: { increment: failedCount },
      },
    });
  } catch (error) {
    console.error(`Failed to update campaign counters for ${campaignId}:`, error);
  }
}

/**
 * Parse template parameters from message content
 * Message content stored as JSON: {"bodyParams": ["John", "20%"], "headerParams": []}
 * Returns array of strings for GupShup
 */
function parseTemplateParams(messageContent?: string): string[] {
  if (!messageContent) {
    return [];
  }

  try {
    const parsed = JSON.parse(messageContent);
    // GupShup typically just needs the values.
    // We prioritize bodyParams. If headerParams exist, they might need to be prepended or handled differently.
    // For now, we'll flatten bodyParams.
    return Array.isArray(parsed.bodyParams) ? parsed.bodyParams.map(String) : [];
  } catch {
    // If not JSON, treat as a single param
    return [messageContent];
  }
}

/**
 * Infer media type from URL extension
 */
function getMediaType(url: string): 'image' | 'video' | 'document' | undefined {
  if (!url) return undefined;
  const lower = url.toLowerCase();
  if (lower.endsWith('.mp4') || lower.endsWith('.mov')) return 'video';
  if (lower.endsWith('.pdf') || lower.endsWith('.doc') || lower.endsWith('.docx')) return 'document';
  return 'image'; // Default to image for jpg, png, etc.
}

/**
 * Dispatch GupShup messages
 * Main function called by the worker
 */
export async function dispatchGupShupMessages(): Promise<BatchSendResult> {
  const messages = await fetchPendingMessages();

  if (messages.length === 0) {
    return { total: 0, sent: 0, failed: 0, errors: [] };
  }

  console.info(`📱 Processing ${messages.length} GupShup messages`);

  // Group messages by storeId
  const messagesByStore = new Map<number, QueuedMessage[]>();
  for (const msg of messages) {
    if (!messagesByStore.has(msg.storeId)) {
      messagesByStore.set(msg.storeId, []);
    }
    messagesByStore.get(msg.storeId)?.push(msg);
  }

  const result: BatchSendResult = {
    total: messages.length,
    sent: 0,
    failed: 0,
    errors: [],
  };

  // Track campaign updates
  const campaignUpdates = new Map<number, { sent: number; failed: number }>();

  // Process each store's messages
  for (const [storeId, storeMessages] of messagesByStore) {
    const config = await getStoreConfig(storeId);

    if (!config) {
      console.error(`❌ No GupShup config for store ${storeId}`);
      // Mark all messages as failed
      for (const msg of storeMessages) {
        await updateMessageStatus(msg.logId, false, undefined, 'Store GupShup not configured');
        result.failed++;
        result.errors.push({
          logId: msg.logId,
          error: 'Store GupShup not configured',
        });

        if (msg.campaignId) {
          if (!campaignUpdates.has(msg.campaignId)) {
            campaignUpdates.set(msg.campaignId, { sent: 0, failed: 0 });
          }
          campaignUpdates.get(msg.campaignId)!.failed++;
        }
      }
      continue;
    }

    const client = createGupShupClient(config);

    for (const msg of storeMessages) {
      try {
        const params = parseTemplateParams(msg.messageContent);

        const sendResult = await client.sendTemplate(
          msg.phoneNumber,
          msg.templateName,
          params,
          msg.mediaUrl,
          msg.mediaUrl ? getMediaType(msg.mediaUrl) : undefined
        );

        if (sendResult.success) {
          await updateMessageStatus(msg.logId, true, sendResult.messageId);
          result.sent++;
          console.info(`✅ GupShup sent to ${msg.phoneNumber.slice(-4)} (ID: ${sendResult.messageId})`);

          if (msg.campaignId) {
            await updateCampaignRecipient(msg.campaignId, msg.customerId, true, sendResult.messageId);
            if (!campaignUpdates.has(msg.campaignId)) {
              campaignUpdates.set(msg.campaignId, { sent: 0, failed: 0 });
            }
            campaignUpdates.get(msg.campaignId)!.sent++;
          }
        } else {
          const errorMsg = sendResult.error || 'Unknown error';
          await updateMessageStatus(msg.logId, false, undefined, errorMsg);

          result.failed++;
          result.errors.push({ logId: msg.logId, error: errorMsg });
          console.error(`❌ GupShup failed: ${errorMsg}`);

          if (msg.campaignId) {
            await updateCampaignRecipient(msg.campaignId, msg.customerId, false, undefined, errorMsg);
            if (!campaignUpdates.has(msg.campaignId)) {
              campaignUpdates.set(msg.campaignId, { sent: 0, failed: 0 });
            }
            campaignUpdates.get(msg.campaignId)!.failed++;
          }
        }
      } catch (error) {
        const errorMsg = (error as Error).message;
        await updateMessageStatus(msg.logId, false, undefined, errorMsg);
        console.error(`❌ GupShup error for ${msg.logId}:`, error);
      }
    }
  }

  // Update campaign counters
  for (const [campaignId, updates] of campaignUpdates) {
    await updateCampaignCounters(campaignId, updates.sent, updates.failed);
  }

  console.info(`📱 GupShup batch complete: ${result.sent} sent, ${result.failed} failed`);

  return result;
}

// Keeping the queueCampaignMessages logic ?
// Actually queueCampaignMessages is usually called by the Main API when starting a campaign.
// That function was in `whatsappDispatcher.ts` but it might be imported by the Campaign Service.
// If I move the working logic to GupShup, I should probably expose a `queueCampaignMessages` here too,
// OR ensure the original `whatsappDispatcher.ts` is still used for QUEUEING (creating DB entries),
// and this new worker is just for PROCESSING.
// Since the user said "replace meta with gupshup entirely", I should probably move the queuing logic here too,
// but the calling code (CampaignService) will need to import it from here.
// For now, I'll export `queueCampaignMessages` from here as well, mirroring the original logic.

export async function queueCampaignMessages(
  campaignId: number,
  templateName: string,
  templateParams: Record<string, string>,
  storeId?: number
): Promise<number> {
  // Logic is identical to original: creates WhatsAppMessageLog entries
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: {
      recipients: {
        where: {
          status: 'PENDING',
          isActive: true,
        },
        include: {
          customer: {
            select: {
              id: true,
              phoneNumber: true,
              name: true,
            },
          },
        },
      },
    },
  });

  if (!campaign) {
    throw new Error('Campaign not found');
  }

  const effectiveStoreId = storeId ?? campaign.storeId;
  if (!effectiveStoreId) {
    throw new Error('Store ID is required for WhatsApp campaigns');
  }

  let queuedCount = 0;

  for (const recipient of campaign.recipients) {
    const personalizedParams = { ...templateParams };
    if (personalizedParams['customer_name'] === '{{customer_name}}') {
      personalizedParams['customer_name'] = recipient.customer.name;
    }

    await prisma.whatsAppMessageLog.create({
      data: {
        campaignId,
        customerId: recipient.customerId,
        storeId: effectiveStoreId,
        phoneNumber: recipient.customer.phoneNumber,
        templateName,
        messageContent: JSON.stringify({ bodyParams: Object.values(personalizedParams) }),
        mediaUrl: campaign.mediaUrl,
        status: 'PENDING',
        retryCount: 0,
      },
    });

    queuedCount++;
  }

  await prisma.campaign.update({
    where: { id: campaignId },
    data: { status: 'SENDING' },
  });

  console.info(`📱 Queued ${queuedCount} GupShup messages for campaign ${campaignId}`);

  return queuedCount;
}
