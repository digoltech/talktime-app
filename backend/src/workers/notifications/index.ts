import { prisma } from '../../configs/database';

import { processEvent } from './notificationProcessor';
import { dispatchPushNotifications } from './pushDispatcher';
 
const BATCH_SIZE = 10;
const POLL_INTERVAL_MS = 3000;

async function fetchEvents() {
  return prisma.$transaction(async (tx) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const events = await tx.$queryRawUnsafe<any[]>(`
      SELECT *
      FROM "NotificationEvent"
      WHERE processed = false
      ORDER BY "createdAt" ASC
      LIMIT ${BATCH_SIZE}
      FOR UPDATE SKIP LOCKED
    `);

    return events;
  });
}

async function runWorker() {
  console.info('🔔 Notification worker started');

  while (true) {
    try {
      const events = await fetchEvents();

      if (events.length === 0) {
        await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
        continue;
      }

      for (const event of events) {
        await processEvent(event);
      }
    } catch (err) {
      console.error('Worker error:', err);
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }
  }
}

setInterval(async () => {
  try {
    await dispatchPushNotifications();
  } catch (e) {
    console.error('Push worker error', e);
  }
}, 10_000);

runWorker();
