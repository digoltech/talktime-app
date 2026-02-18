import { prisma } from '../configs/database';
import { NotificationType } from '../utils/constants';
import { sendPushForNotification } from '../workers/notifications/pushService';

export async function processMissedFollowUps() {
  const now = new Date();

  const missed = await prisma.followUp.findMany({
    where: {
      followUpDate: { lt: now },
      status: 'PENDING',
    },
    include: {
      assignedTo: true,
      customer: true,
    },
  });

  for (const followUp of missed) {
    await prisma.$transaction(async (tx) => {
      await tx.followUp.update({
        where: { id: followUp.id },
        data: { status: 'MISSED' },
      });

      if (followUp.assignedToId) {
        await tx.notification.create({
          data: {
            userId: followUp.assignedToId,
            title: 'Missed Follow-up',
            message: `You missed a follow-up with ${followUp.customer.name}`,
            type: NotificationType.FOLLOW_UP_MISSED,
            entity: 'FollowUp',
            entityId: followUp.id,
          },
        });
      }
    });

    // Trigger push notification
    if (followUp.assignedToId) {
      sendPushForNotification(followUp.assignedToId).catch((err) => {
        console.error(`Failed to send push for missed follow-up ${followUp.id}:`, err);
      });
    }
  }
}

export const markMissedFollowUps = async () => {
  const now = new Date();

  await prisma.followUp.updateMany({
    where: {
      followUpDate: { lt: now },
      status: 'PENDING',
    },
    data: {
      status: 'MISSED',
    },
  });
};
