import { Prisma } from '@prisma/client';

import { prisma } from '../configs/database';

import { EventPayloadMap } from './eventPayloads';

export async function emitEvent<T extends keyof EventPayloadMap>(
  eventType: T,
  payload: EventPayloadMap[T],
  entity?: string,
  entityId?: number
) {
  await prisma.notificationEvent.create({
    data: {
      eventType,
      entity,
      entityId,
      payload: payload as Prisma.InputJsonValue,
    },
  });
}
