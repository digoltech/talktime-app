import { prisma } from '../configs/database';
import type { BatchSendResult, QueuedMessage } from '../workers/gupshup/gupshupTypes';

import { applyDeliveryStatusByMessageId, markMessageSent } from './whatsappStatusService';

const BATCH_SIZE = 50;
const MAX_RETRY_COUNT = 3;
const messageTimers = new Map<string, NodeJS.Timeout>();
const templateTimers = new Map<number, NodeJS.Timeout>();
const processingLogs = new Set<number>();

const getTransportMode = () => (process.env.WHATSAPP_TRANSPORT_MODE || 'SIMULATED').toUpperCase();

const hashMessage = (message: QueuedMessage) => {
  const source = `${message.campaignId ?? 0}:${message.customerId}:${message.phoneNumber}:${message.logId}`;
  let hash = 0;

  for (let index = 0; index < source.length; index += 1) {
    hash = (hash * 31 + source.charCodeAt(index)) % 1000003;
  }

  return Math.abs(hash);
};

const buildMessageId = (logId: number) => `sim-wa-${logId}-${Date.now()}`;

const scheduleStatusStep = (key: string, delayMs: number, task: () => Promise<void>) => {
  if (messageTimers.has(key)) {
    return;
  }

  const timer = setTimeout(async () => {
    try {
      await task();
    } catch (error) {
      console.error(`WhatsApp simulation step failed for ${key}:`, error);
    } finally {
      messageTimers.delete(key);
    }
  }, delayMs);

  messageTimers.set(key, timer);
};

const fetchPendingMessages = async (): Promise<QueuedMessage[]> => {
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

  return messages.map((message) => ({
    logId: message.id,
    campaignId: message.campaignId ?? undefined,
    customerId: message.customerId,
    storeId: message.storeId ?? 0,
    phoneNumber: message.phoneNumber,
    templateName: message.templateName ?? '',
    messageContent: message.messageContent ?? undefined,
    mediaUrl: message.mediaUrl ?? undefined,
    retryCount: message.retryCount,
    createdAt: message.createdAt,
  }));
};

export const determineSimulatedOutcome = (
  message: QueuedMessage
): 'READ' | 'DELIVERED' | 'FAILED' => {
  if (!message.phoneNumber?.trim() || !message.templateName?.trim()) {
    return 'FAILED';
  }

  const bucket = hashMessage(message) % 100;
  if (bucket < 5) return 'FAILED';
  if (bucket < 15) return 'DELIVERED';
  return 'READ';
};

export const simulateMessageLifecycle = async (logId: number): Promise<void> => {
  if (processingLogs.has(logId)) {
    return;
  }

  processingLogs.add(logId);

  try {
    const message = await prisma.whatsAppMessageLog.findUnique({
      where: { id: logId },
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
        status: true,
        messageId: true,
      },
    });

    if (!message || message.status !== 'PENDING') {
      return;
    }

    const queuedMessage: QueuedMessage = {
      logId: message.id,
      campaignId: message.campaignId ?? undefined,
      customerId: message.customerId,
      storeId: message.storeId ?? 0,
      phoneNumber: message.phoneNumber,
      templateName: message.templateName ?? '',
      messageContent: message.messageContent ?? undefined,
      mediaUrl: message.mediaUrl ?? undefined,
      retryCount: message.retryCount,
      createdAt: message.createdAt,
    };

    const messageId = message.messageId || buildMessageId(message.id);
    const sentAt = new Date();
    // Atomic claim prevents duplicate simulated sends across multiple stateless server instances.
    const claimed = await prisma.whatsAppMessageLog.updateMany({
      where: { id: logId, status: 'PENDING' },
      data: { status: 'SENT' },
    });
    if (claimed.count === 0) {
      return;
    }
    await markMessageSent(logId, messageId, sentAt);

    const outcome = determineSimulatedOutcome(queuedMessage);

    if (outcome === 'FAILED') {
      scheduleStatusStep(`failed:${logId}`, 900, async () => {
        await applyDeliveryStatusByMessageId(
          messageId,
          'FAILED',
          new Date(),
          'Simulated provider delivery failure'
        );
      });
      return;
    }

    scheduleStatusStep(`delivered:${logId}`, 1200, async () => {
      await applyDeliveryStatusByMessageId(messageId, 'DELIVERED', new Date());
    });

    if (outcome === 'READ') {
      scheduleStatusStep(`read:${logId}`, 2400, async () => {
        await applyDeliveryStatusByMessageId(messageId, 'READ', new Date());
      });
    }
  } finally {
    processingLogs.delete(logId);
  }
};

export const processPendingMessages = async (): Promise<BatchSendResult> => {
  if (getTransportMode() !== 'SIMULATED') {
    return { total: 0, sent: 0, failed: 0, errors: [] };
  }

  const messages = await fetchPendingMessages();

  await Promise.all(
    messages.map(async (message) => {
      await simulateMessageLifecycle(message.logId);
    })
  );

  const failedLogs = messages
    .filter((message) => determineSimulatedOutcome(message) === 'FAILED')
    .map((message) => ({
      logId: message.logId,
      error: 'Simulated provider delivery failure',
    }));

  return {
    total: messages.length,
    sent: messages.length,
    failed: failedLogs.length,
    errors: failedLogs,
  };
};

export const scheduleTemplateApproval = async (templateId: number): Promise<void> => {
  if (getTransportMode() !== 'SIMULATED' || templateTimers.has(templateId)) {
    return;
  }

  const delayMs = 1000 + (templateId % 3) * 1000;

  const timer = setTimeout(async () => {
    try {
      const template = await prisma.messageTemplate.findUnique({
        where: { id: templateId },
        select: {
          id: true,
          whatsappStatus: true,
          whatsappTemplateId: true,
        },
      });

      if (!template || template.whatsappStatus !== 'PENDING_APPROVAL') {
        return;
      }

      await prisma.messageTemplate.update({
        where: { id: templateId },
        data: {
          whatsappStatus: 'APPROVED',
          whatsappTemplateId: template.whatsappTemplateId || `sim-template-${templateId}`,
          rejectionReason: null,
        },
      });
    } catch (error) {
      console.error(`Failed to auto-approve template ${templateId}:`, error);
    } finally {
      templateTimers.delete(templateId);
    }
  }, delayMs);

  templateTimers.set(templateId, timer);
};
