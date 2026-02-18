/* eslint-disable @typescript-eslint/no-explicit-any */
import { prisma } from '../../configs/database';
import { NotificationType } from '../../utils/constants';

import { sendPushForNotification } from './pushService';

interface CreateNotificationsInput {
  event: any;
  recipients: number[];
}

export async function createNotifications({ event, recipients }: CreateNotificationsInput) {
  const notifications = recipients.map((userId) => ({
    userId,
    title: buildTitle(event),
    message: buildMessage(event),
    type: event.eventType,
    entity: event.entity,
    entityId: event.entityId,
  }));

  await prisma.notification.createMany({
    data: notifications,
    skipDuplicates: true,
  });

  // Send push notifications (non-blocking)
  for (const n of notifications) {
    sendPushForNotification(n.userId).catch((error) => {
      console.error(`Failed to send push notification to user ${n.userId}:`, error);
    });
  }
}

interface NotifyInput {
  userIds: number[];
  title: string;
  message: string;
  type: NotificationType;
  entity?: string;
  entityId?: number;
}

export async function notify({ userIds, title, message, type, entity, entityId }: NotifyInput) {
  if (!userIds.length) return;

  await prisma.notification.createMany({
    data: userIds.map((userId) => ({
      userId,
      title,
      message,
      type,
      entity,
      entityId,
    })),
  });

  for (const userId of userIds) {
    sendPushForNotification(userId).catch((error) => {
      console.error(`Failed to send push notification to user ${userId}:`, error);
    });
  }
}

function buildTitle(event: any): string {
  switch (event.eventType) {
    case 'DISCOUNT_REQUEST_CREATED':
      return 'New Discount Request';
    case 'FOLLOW_UP_OVERDUE':
      return 'Follow-up Overdue';
    case 'SALE_COMPLETED':
      return 'Sale Completed';
    case 'OLD_PHONE_SALE_REQUESTED':
      return 'Old Phone sale requested';
    default:
      return 'Notification';
  }
}

function buildMessage(event: any): string {
  switch (event.eventType) {
    case 'DISCOUNT_REQUEST_CREATED':
      return 'A new discount request requires approval.';
    case 'FOLLOW_UP_OVERDUE':
      return 'A follow-up is overdue. Please take action.';
    case 'SALE_COMPLETED':
      return 'A sale has been completed.';
    case 'OLD_PHONE_SALE_REQUESTED':
      return 'Old Phone sale requested';
    default:
      return 'You have a new notification.';
  }
}
