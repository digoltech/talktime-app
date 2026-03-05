import { prisma } from '../../configs/database';

import { sendExpoPush } from './expoPushAdapter';
import { PUSH_ELIGIBLE_TYPES } from './pushEligibleTypes';


export async function dispatchPushNotifications() {
  // Find unread notifications eligible for push
  const notifications = await prisma.notification.findMany({
    where: {
      read: false,
      notificationDeliveries: {
        none: {},
      },
      type: { in: Array.from(PUSH_ELIGIBLE_TYPES) },
      user: {
        isActive: true,
      },
    },
    take: 50, // Process in batches
    include: {
      user: {
        include: {
          userDevices: {
            where: { isActive: true },
          },
        },
      },
    },
    orderBy: { createdAt: 'asc' },
  });

  if (notifications.length === 0) {
    return;
  }

  console.info(`📤 Dispatching ${notifications.length} push notifications`);

  for (const notification of notifications) {
    const devices = notification.user.userDevices;

    if (devices.length === 0) {
      await prisma.notificationDelivery.create({
        data: {
          notificationId: notification.id,
          deviceToken: `NO_DEVICE:${notification.userId}`,
          channel: 'EXPO',
          status: 'FAILED',
          error: 'No active device token registered for user',
        },
      });
      continue;
    }

    // Send push notification to all user's active devices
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
            notificationId: notification.id,
          },
        });

        // Record successful delivery
        await prisma.notificationDelivery.create({
          data: {
            notificationId: notification.id,
            deviceToken: device.token,
            channel: 'EXPO',
            status: 'SENT',
          },
        });

        console.info(`✅ Push sent to user ${notification.userId} on device ${device.platform}`);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Unknown error';
        
        console.error(`❌ Push failed for notification ${notification.id}, device ${device.token}:`, errorMessage);

        // Record failed delivery
        await prisma.notificationDelivery.create({
          data: {
            notificationId: notification.id,
            deviceToken: device.token,
            channel: 'EXPO',
            status: 'FAILED',
            error: errorMessage.slice(0, 300),
          },
        });
      }
    }
  }
}

export async function dispatchPushToUser(userId: number, notificationId: number) {
  const notification = await prisma.notification.findUnique({
    where: { id: notificationId },
  });

  if (!notification) {
    throw new Error(`Notification ${notificationId} not found`);
  }

  const devices = await prisma.userDevice.findMany({
    where: {
      userId,
      isActive: true,
    },
  });

  if (devices.length === 0) {
    console.info(`No active devices found for user ${userId}`);
    return;
  }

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
          notificationId: notification.id,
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

      console.info(`✅ Push sent to user ${userId} on device ${device.platform}`);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      
      console.error(`❌ Push failed for user ${userId}, device ${device.token}:`, errorMessage);

      await prisma.notificationDelivery.create({
        data: {
          notificationId: notification.id,
          deviceToken: device.token,
          channel: 'EXPO',
          status: 'FAILED',
          error: errorMessage.slice(0, 300),
        },
      });
    }
  }
}
