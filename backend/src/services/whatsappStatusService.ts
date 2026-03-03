import { WhatsAppDeliveryStatus } from '@prisma/client';

import { prisma } from '../configs/database';

type SimulatedStatus = 'SENT' | 'DELIVERED' | 'READ' | 'FAILED';

const isSameOrLaterStatus = (
  current: WhatsAppDeliveryStatus,
  next: SimulatedStatus
): boolean => {
  if (current === next) return true;

  if (current === 'READ') return true;
  if (current === 'DELIVERED' && next === 'SENT') return true;
  if (current === 'FAILED' && next !== 'SENT') return true;
  if (current === 'DELIVERED' && next === 'FAILED') return true;

  return false;
};

const updateCampaignCompletionState = async (campaignId: number, timestamp: Date) => {
  const pendingCount = await prisma.campaignRecipient.count({
    where: {
      campaignId,
      isActive: true,
      deliveryStatus: { in: ['PENDING', 'SENT'] },
    },
  });

  if (pendingCount > 0) {
    return;
  }

  const successfulCount = await prisma.campaignRecipient.count({
    where: {
      campaignId,
      isActive: true,
      deliveryStatus: { in: ['DELIVERED', 'READ'] },
    },
  });

  await prisma.campaign.update({
    where: { id: campaignId },
    data: {
      status: successfulCount > 0 ? 'SENT' : 'FAILED',
      sentAt: timestamp,
    },
  });
};

export const markMessageSent = async (
  logId: number,
  messageId: string,
  timestamp: Date
): Promise<boolean> => {
  const log = await prisma.whatsAppMessageLog.findUnique({
    where: { id: logId },
    select: {
      id: true,
      messageId: true,
      status: true,
      sentAt: true,
      campaignId: true,
      customerId: true,
      isActive: true,
    },
  });

  if (!log || !log.isActive) {
    return false;
  }

  await prisma.$transaction(async (tx) => {
    const logData: Record<string, unknown> = {};
    if (!log.messageId) logData.messageId = messageId;
    if (log.status === 'PENDING') {
      logData.status = 'SENT';
      logData.sentAt = log.sentAt ?? timestamp;
      logData.failureReason = null;
    }

    if (Object.keys(logData).length > 0) {
      await tx.whatsAppMessageLog.update({
        where: { id: log.id },
        data: logData,
      });
    }

    if (!log.campaignId) {
      return;
    }

    const recipient = await tx.campaignRecipient.findUnique({
      where: {
        campaignId_customerId: {
          campaignId: log.campaignId,
          customerId: log.customerId,
        },
      },
      select: {
        id: true,
        status: true,
        sentAt: true,
        deliveryStatus: true,
        whatsappMessageId: true,
      },
    });

    if (!recipient) {
      return;
    }

    const shouldIncrementSent = recipient.deliveryStatus === 'PENDING';
    const recipientData: Record<string, unknown> = {};

    if (!recipient.whatsappMessageId) {
      recipientData.whatsappMessageId = messageId;
    }
    if (recipient.status === 'PENDING') {
      recipientData.status = 'SENT';
    }
    if (recipient.deliveryStatus === 'PENDING') {
      recipientData.deliveryStatus = 'SENT';
    }
    if (!recipient.sentAt) {
      recipientData.sentAt = timestamp;
    }

    if (Object.keys(recipientData).length > 0) {
      await tx.campaignRecipient.update({
        where: { id: recipient.id },
        data: recipientData,
      });
    }

    if (shouldIncrementSent) {
      await tx.campaign.update({
        where: { id: log.campaignId },
        data: {
          sentToCount: { increment: 1 },
        },
      });
    }
  });

  return true;
};

export const applyDeliveryStatusByMessageId = async (
  messageId: string,
  status: SimulatedStatus,
  timestamp: Date,
  failureReason?: string
): Promise<boolean> => {
  const log = await prisma.whatsAppMessageLog.findUnique({
    where: { messageId },
    select: {
      id: true,
      campaignId: true,
      customerId: true,
      status: true,
      sentAt: true,
      deliveredAt: true,
      readAt: true,
      failedAt: true,
      isActive: true,
    },
  });

  if (!log || !log.isActive) {
    return false;
  }

  if (status !== 'SENT' && isSameOrLaterStatus(log.status, status)) {
    return false;
  }

  if (status === 'SENT') {
    return markMessageSent(log.id, messageId, timestamp);
  }

  await prisma.$transaction(async (tx) => {
    const nextLogData: Record<string, unknown> = {};

    if (status === 'DELIVERED') {
      nextLogData.status = 'DELIVERED';
      nextLogData.deliveredAt = log.deliveredAt ?? timestamp;
    }

    if (status === 'READ') {
      nextLogData.status = 'READ';
      nextLogData.deliveredAt = log.deliveredAt ?? timestamp;
      nextLogData.readAt = log.readAt ?? timestamp;
    }

    if (status === 'FAILED') {
      nextLogData.status = 'FAILED';
      nextLogData.failedAt = log.failedAt ?? timestamp;
      nextLogData.failureReason = failureReason ?? 'Simulated WhatsApp delivery failure';
    }

    await tx.whatsAppMessageLog.update({
      where: { id: log.id },
      data: nextLogData,
    });

    if (!log.campaignId) {
      return;
    }

    const recipient = await tx.campaignRecipient.findUnique({
      where: {
        campaignId_customerId: {
          campaignId: log.campaignId,
          customerId: log.customerId,
        },
      },
      select: {
        id: true,
        status: true,
        sentAt: true,
        deliveredAt: true,
        readAt: true,
        deliveryStatus: true,
      },
    });

    if (!recipient || isSameOrLaterStatus(recipient.deliveryStatus, status)) {
      return;
    }

    const incrementDelivered =
      (status === 'DELIVERED' || status === 'READ') &&
      recipient.deliveryStatus !== 'DELIVERED' &&
      recipient.deliveryStatus !== 'READ';
    const incrementRead = status === 'READ' && recipient.deliveryStatus !== 'READ';
    const incrementFailed = status === 'FAILED' && recipient.deliveryStatus !== 'FAILED';

    const recipientData: Record<string, unknown> = {};

    if (status === 'DELIVERED') {
      recipientData.deliveryStatus = 'DELIVERED';
      recipientData.deliveredAt = recipient.deliveredAt ?? timestamp;
    }

    if (status === 'READ') {
      recipientData.deliveryStatus = 'READ';
      recipientData.deliveredAt = recipient.deliveredAt ?? timestamp;
      recipientData.readAt = recipient.readAt ?? timestamp;
    }

    if (status === 'FAILED') {
      recipientData.deliveryStatus = 'FAILED';
      recipientData.status = 'FAILED';
      recipientData.failureReason = failureReason ?? 'Simulated WhatsApp delivery failure';
    }

    await tx.campaignRecipient.update({
      where: { id: recipient.id },
      data: recipientData,
    });

    const campaignData: Record<string, unknown> = {};

    if (incrementDelivered) {
      campaignData.deliveredCount = { increment: 1 };
    }
    if (incrementRead) {
      campaignData.readCount = { increment: 1 };
    }
    if (incrementFailed) {
      campaignData.failedCount = { increment: 1 };
    }

    if (Object.keys(campaignData).length > 0) {
      await tx.campaign.update({
        where: { id: log.campaignId },
        data: campaignData,
      });
    }
  });

  if (log.campaignId) {
    await updateCampaignCompletionState(log.campaignId, timestamp);
  }

  return true;
};
