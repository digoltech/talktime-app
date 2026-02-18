import { prisma } from '../../configs/database';

import { sendExpoPush } from './expoPushAdapter';

export async function sendPushForNotification(userId: number) {
  // Get user's active devices
  const devices = await prisma.userDevice.findMany({
    where: {
      userId,
      isActive: true,
    },
  });

  if (devices.length === 0) return;

  // Get the latest unread notification for this user
  const notification = await prisma.notification.findFirst({
    where: {
      userId,
      read: false,
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

  if (!notification) return;

  for (const device of devices) {
    try {
      await sendExpoPush({
        to: device.token,
        title: notification.title,
        body: notification.message,
        data: {
          type: notification.type,
          entity: notification.entity,
          entityId: notification.entityId,
        },
      });

      await prisma.notificationDelivery.create({
        data: {
          notificationId: notification.id,
          deviceToken: device.token,
          channel: 'EXPO',
          status: 'SENT',
        },
      });
    } catch (err) {
      await prisma.notificationDelivery.create({
        data: {
          notificationId: notification.id,
          deviceToken: device.token,
          channel: 'EXPO',
          status: 'FAILED',
          error: err instanceof Error ? err.message.slice(0, 300) : 'Unknown error',
        },
      });
    }
  }
}
