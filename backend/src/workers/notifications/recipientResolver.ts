import { prisma } from '../../configs/database';
import { EventType } from '../../events/eventTypes';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function resolveRecipients(event: any): Promise<number[]> {
  switch (event.eventType) {
    case EventType.DISCOUNT_REQUEST_CREATED: {
      const { storeId } = event.payload;
      const admins = await prisma.user.findMany({
        where: {
          storeId,
          role: 'ADMIN',
          isActive: true,
        },
        select: { id: true },
      });
      return admins.map((u) => u.id);
    }

    case EventType.OLD_PHONE_SALE_REQUESTED: {
      const { storeId } = event.payload;
      const admins = await prisma.user.findMany({
        where: {
          storeId,
          role: 'ADMIN',
          isActive: true,
        },
        select: { id: true },
      });
      return admins.map((u) => u.id);
    }

    case EventType.FOLLOW_UP_OVERDUE: {
      const { assignedToId } = event.payload;
      return assignedToId ? [assignedToId] : [];
    }

    case EventType.SALE_COMPLETED: {
      const { storeId } = event.payload;
      const managers = await prisma.user.findMany({
        where: {
          storeId,
          role: 'STORE_MANAGER',
          isActive: true,
        },
        select: { id: true },
      });
      return managers.map((u) => u.id);
    }

    default:
      return [];
  }
}
