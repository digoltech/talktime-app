/* eslint-disable @typescript-eslint/no-explicit-any */
import { prisma } from '../../configs/database';

import { createNotifications } from './notificationFactory';
import { resolveRecipients } from './recipientResolver';

export async function processEvent(event: any) {
  try {
    const recipients = await resolveRecipients(event);

    if (recipients.length === 0) {
      await markProcessed(event.id);
      return;
    }

    await createNotifications({
      event,
      recipients,
    });

    await markProcessed(event.id);
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown error';
    
    console.error(`Failed to process notification event ${event.id}:`, errorMessage);
    
    await prisma.notificationEvent.update({
      where: { id: event.id },
      data: {
        retryCount: { increment: 1 },
        lastError: errorMessage.slice(0, 500),
      },
    });

    // optional dead-letter logic
    if (event.retryCount >= 5) {
      await markProcessed(event.id);
    }
  }
}

async function markProcessed(id: number) {
  await prisma.notificationEvent.update({
    where: { id },
    data: {
      processed: true,
      processedAt: new Date(),
    },
  });
}
