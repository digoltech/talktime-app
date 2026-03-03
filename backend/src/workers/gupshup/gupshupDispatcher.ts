/**
 * GupShup Dispatcher (temporary simulator-backed transport)
 * Keeps the existing queue API intact while routing outbound delivery
 * through the in-app WhatsApp simulator until real provider APIs are enabled.
 */

import { prisma } from '../../configs/database';
import { processPendingMessages } from '../../services/whatsappSimulatorService';

import type { BatchSendResult } from './gupshupTypes';

export async function dispatchGupShupMessages(): Promise<BatchSendResult> {
  return processPendingMessages();
}

export async function queueCampaignMessages(
  campaignId: number,
  templateName: string,
  templateParams: Record<string, string>,
  storeId?: number
): Promise<number> {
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

    queuedCount += 1;
  }

  await prisma.campaign.update({
    where: { id: campaignId },
    data: { status: 'SENDING' },
  });

  console.info(`📱 Queued ${queuedCount} simulated WhatsApp messages for campaign ${campaignId}`);

  return queuedCount;
}
