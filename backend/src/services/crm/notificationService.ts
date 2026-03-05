import { prisma } from '../../configs/database';
import { NotificationType } from '../../utils/constants';

export const createNotification = async ({
  userId,
  title,
  message,
  type,
  entity,
  entityId,
}: {
  userId: number;
  title: string;
  message: string;
  type: NotificationType;
  entity?: string;
  entityId?: number;
}) => {
  return prisma.notification.create({
    data: {
      userId,
      title,
      message,
      type,
      entity,
      entityId,
    },
  });
};

export const bulkCreateNotifications = async (
  notifications: Parameters<typeof createNotification>[0][]
) => {
  if (!notifications.length) return;

  await prisma.notification.createMany({
    data: notifications,
  });
};


export async function getUserNotifications(userId: number, page = 1, limit = 20) {
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.notification.count({ where: { userId } }),
  ]);

  return {
    items,
    total,
    page,
    totalPages: Math.ceil(total / limit),
  };
}

export async function getUnreadCount(userId: number) {
  return prisma.notification.count({
    where: { userId, read: false },
  });
}

export async function markAsRead(userId: number, notificationId: number) {
  return prisma.notification.updateMany({
    where: {
      id: notificationId,
      userId,
      read: false,
    },
    data: {
      read: true,
      readAt: new Date(),
    },
  });
}

export async function markAllAsRead(userId: number) {
  return prisma.notification.updateMany({
    where: { userId, read: false },
    data: {
      read: true,
      readAt: new Date(),
    },
  });
}

export async function registerUserDevice(userId: number, token: string, platform: string) {
  return prisma.userDevice.upsert({
    where: { token },
    update: {
      isActive: true,
      platform,
      userId,
    },
    create: {
      userId,
      token,
      platform,
      isActive: true,
    },
  });
}

export async function unregisterUserDevice(userId: number, token: string) {
  return prisma.userDevice.updateMany({
    where: {
      userId,
      token,
      isActive: true,
    },
    data: {
      isActive: false,
    },
  });
}
