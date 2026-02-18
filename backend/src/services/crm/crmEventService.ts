import { prisma } from '../../configs/database';
import { NotificationType } from '../../utils/constants';

interface CRMEventPayload {
  customerId: number;
  userId?: number;
  leadId?: number;
  followUpId?: number;
  storeId?: number;
}

export enum CRMEvent {
  LEAD_CREATED = 'LEAD_CREATED',
  FOLLOW_UP_CREATED = 'FOLLOW_UP_CREATED',
  FOLLOW_UP_DUE = 'FOLLOW_UP_DUE',
  SALE_COMPLETED = 'SALE_COMPLETED',
}

async function handleSaleCompleted({ customerId, userId }: CRMEventPayload) {
  // 1. In-app notification to employee
  if (userId) {
    await prisma.notification.create({
      data: {
        userId,
        title: 'Sale completed 🎉',
        message: 'A customer purchase has been successfully completed.',
        type: NotificationType.SALE_COMPLETED,
      },
    });
  }

  // 2. Log customer activity
  await prisma.customerActivity.create({
    data: {
      customerId,
      activityType: 'SALE_COMPLETED',
      description: 'Customer completed a purchase',
    },
  });

  // 3. Mark leads as WON
  await prisma.lead.updateMany({
    where: {
      customerId,
      status: 'PENDING',
    },
    data: {
      status: 'WON',
    },
  });

  // 4. Resolve follow-ups
  await prisma.followUp.updateMany({
    where: {
      customerId,
      status: 'PENDING',
    },
    data: {
      status: 'RESOLVED',
    },
  });
}

async function handleFollowUpCreated({ userId, followUpId }: CRMEventPayload) {
  if (!userId) return;

  await prisma.notification.create({
    data: {
      userId,
      title: 'New follow-up assigned',
      message: 'You have a new customer follow-up to handle.',
      type: NotificationType.FOLLOW_UP_ASSIGNED,
      entity: 'FollowUp',
      entityId: followUpId,
    },
  });
}

async function handleLeadCreated({ userId, leadId }: CRMEventPayload) {
  if (!userId) return;

  await prisma.notification.create({
    data: {
      userId,
      title: 'New lead created',
      message: 'You have a new lead to handle.',
      type: NotificationType.LEAD_CREATED,
      entity: 'Lead',
      entityId: leadId,
    },
  });
}

export async function handleCRMEvent(event: CRMEvent, payload: CRMEventPayload) {
  switch (event) {
    case CRMEvent.SALE_COMPLETED:
      await handleSaleCompleted(payload);
      break;

    case CRMEvent.FOLLOW_UP_CREATED:
      await handleFollowUpCreated(payload);
      break;

    case CRMEvent.LEAD_CREATED:
      await handleLeadCreated(payload);
      break;

    default:
      break;
  }
}
