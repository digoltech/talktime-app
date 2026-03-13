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

  const sale = await prisma.sale.findFirst({
    where: { customerId },
    orderBy: { createdAt: 'desc' },
    select: { id: true, storeId: true, paymentMethod: true, inventoryType: true, totalPrice: true },
  });

  if (sale) {
    const baseDate = new Date();
    const scheduleAfterDays = (days: number) => new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);
    const journeys = [
      {
        journeyType: 'FEEDBACK_REQUEST',
        scheduledFor: scheduleAfterDays(2),
      },
      {
        journeyType: 'ACCESSORIES_UPSELL',
        scheduledFor: scheduleAfterDays(7),
      },
      {
        journeyType: 'REFERRAL_REQUEST',
        scheduledFor: scheduleAfterDays(14),
      },
      {
        journeyType: 'UPGRADE_REMINDER',
        scheduledFor: scheduleAfterDays(90),
      },
    ];

    await prisma.customerJourney.createMany({
      data: journeys.map((journey) => ({
        customerId,
        saleId: sale.id,
        storeId: sale.storeId,
        journeyType: journey.journeyType,
        status: 'PENDING',
        scheduledFor: journey.scheduledFor,
        metadata: {
          inventoryType: sale.inventoryType,
          paymentMethod: sale.paymentMethod,
          totalPrice: sale.totalPrice,
        },
      })),
      skipDuplicates: false,
    });
  }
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
