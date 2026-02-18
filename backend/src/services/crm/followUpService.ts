import { prisma } from '../../configs/database';
import { NotificationType } from '../../utils/constants';

interface CreateFollowUpInput {
  customerId: number;
  leadId?: number;
  assignedToId?: number;
  followUpDate: string;
  note?: string;
  type?: string;
  createdById: number;
  storeId: number;
}

export async function createFollowUpService(data: CreateFollowUpInput) {
  return prisma.$transaction(async (tx) => {
    const followUp = await tx.followUp.create({
      data: {
        customerId: data.customerId,
        leadId: data.leadId,
        createdById: data.createdById,
        assignedToId: data.assignedToId ?? data.createdById,
        followUpDate: new Date(data.followUpDate),
        note: data.note,
        type: data.type ?? 'CALL',
        status: 'PENDING',
        storeId: data.storeId,
      },
    });

    await tx.customerActivity.create({
      data: {
        customerId: data.customerId,
        activityType: 'FOLLOW_UP_CREATED',
        entity: 'FollowUp',
        entityId: followUp.id,
        description: 'New follow-up scheduled',
      },
    });

    await tx.notification.create({
      data: {
        userId: data.assignedToId ?? data.createdById,
        title: 'New follow-up assigned',
        message: 'You have a new customer follow-up to handle.',
        type: NotificationType.FOLLOW_UP_ASSIGNED,
        entity: 'FollowUp',
        entityId: followUp.id,
      },
    });

    const followUpTime = new Date(data.followUpDate);

    await tx.scheduledNotification.createMany({
      data: [
        {
          userId: data.assignedToId ?? data.createdById,
          customerId: data.customerId,
          followUpId: followUp.id,
          sendAt: new Date(followUpTime.getTime() - 30 * 60 * 1000),
          channel: 'IN_APP',
          status: 'PENDING',
        },
        {
          userId: data.assignedToId ?? data.createdById,
          customerId: data.customerId,
          followUpId: followUp.id,
          sendAt: followUpTime,
          channel: 'IN_APP',
          status: 'PENDING',
        },
      ],
    });

    return followUp;
  });
}

export const createAutoFollowUp = async ({
  customerId,
  leadId,
  storeId,
  assignedToId,
  createdById,
  followUpDate,
  note,
  type = 'AUTO',
}: {
  customerId: number;
  leadId?: number;
  storeId: number;
  assignedToId?: number;
  createdById: number;
  followUpDate: Date;
  note?: string;
  type?: string;
}) => {
  return prisma.$transaction(async (tx) => {
    const followUp = await tx.followUp.create({
      data: {
        customerId,
        leadId,
        storeId,
        assignedToId: assignedToId ?? createdById,
        createdById,
        followUpDate,
        note,
        type,
        status: 'PENDING',
      },
    });

    await tx.customerActivity.create({
      data: {
        customerId,
        activityType: 'FOLLOW_UP_CREATED',
        entity: 'FollowUp',
        entityId: followUp.id,
        description: 'Auto follow-up scheduled',
      },
    });

    await tx.notification.create({
      data: {
        userId: assignedToId ?? createdById,
        title: 'New follow-up assigned',
        message: 'You have a new customer follow-up to handle.',
        type: NotificationType.FOLLOW_UP_ASSIGNED,
        entity: 'FollowUp',
        entityId: followUp.id,
      },
    });

    await tx.scheduledNotification.createMany({
      data: [
        {
          userId: assignedToId ?? createdById,
          customerId,
          followUpId: followUp.id,
          sendAt: new Date(followUpDate.getTime() - 30 * 60 * 1000),
          channel: 'IN_APP',
          status: 'PENDING',
        },
        {
          userId: assignedToId ?? createdById,
          customerId,
          followUpId: followUp.id,
          sendAt: followUpDate,
          channel: 'IN_APP',
          status: 'PENDING',
        },
      ],
    });

    return followUp;
  });
};
