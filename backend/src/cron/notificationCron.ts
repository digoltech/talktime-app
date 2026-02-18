import { prisma } from '../configs/database';
import { NotificationType } from '../utils/constants';
import { sendPushForNotification } from '../workers/notifications/pushService';

export async function processScheduledNotifications() {
  const now = new Date();

  const jobs = await prisma.scheduledNotification.findMany({
    where: {
      sendAt: { lte: now },
      status: 'PENDING',
    },
    include: {
      user: true,
      customer: true,
    },
  });

  for (const job of jobs) {
    if (!job.userId) continue;

    await prisma.$transaction([
      prisma.notification.create({
        data: {
          userId: job.userId,
          title: 'Follow-up Reminder',
          message: job.customer
            ? `Follow up with ${job.customer.name}`
            : 'You have a follow-up scheduled',
          type: NotificationType.FOLLOW_UP_REMINDER,
          entity: 'FollowUp',
          entityId: job.followUpId,
        },
      }),
      prisma.scheduledNotification.update({
        where: { id: job.id },
        data: { status: 'SENT' },
      }),
    ]);

    // Trigger push notification
    sendPushForNotification(job.userId).catch((err) => {
      console.error(`Failed to send push for scheduled notification ${job.id}:`, err);
    });
  }
}
