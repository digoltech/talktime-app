import cron, { ScheduledTask } from 'node-cron';

import { prisma } from '../configs/database';
import { cleanupExpiredIdempotencyRecords } from '../middlewares/idempotency';
import { runBackgroundQueueTick } from '../services/backgroundQueueService';
import { runNightlyLeadScoreBackfill } from '../services/crm/leadScoringService';
import { withDistributedLock } from '../services/distributedCoordService';
import { runOpsAutomation } from '../services/opsService';
import { registerAllQueueHandlers } from '../services/queueHandlers';
import {
  processPendingSalesSummaryRefreshTasks,
  runNightlySalesSummaryReconcile,
} from '../services/salesSummaryService';

import { processMissedFollowUps } from './followUpCron';
import { processScheduledNotifications } from './notificationCron';

let tasks: ScheduledTask[] = [];

export function stopCrons() {
  tasks.forEach((task) => task.stop());
  tasks = [];
}

export function startCrons() {
  registerAllQueueHandlers();

  // Every minute → reminders, queued background jobs & summary refresh (leader-locked across replicas)
  tasks.push(
    cron.schedule('* * * * *', async () => {
      await withDistributedLock('cron:minute-worker', 55_000, async () => {
        await processScheduledNotifications();
        await processPendingSalesSummaryRefreshTasks(120);
        await runBackgroundQueueTick({ maxJobs: 20 });
      });
    })
  );

  // Every 10 minutes → missed follow-ups + expired idempotency key cleanup
  tasks.push(
    cron.schedule('*/10 * * * *', async () => {
      await withDistributedLock('cron:ten-min-maintenance', 8 * 60_000, async () => {
        await processMissedFollowUps();
        await cleanupExpiredIdempotencyRecords();
      });
    })
  );

  tasks.push(
    cron.schedule('*/30 * * * *', async () => {
      await withDistributedLock('cron:ops-automation', 25 * 60_000, async () => {
        const users = await prisma.user.findMany({
          where: {
            isActive: true,
            role: { in: ['ADMIN', 'STORE_MANAGER'] },
            storeId: { not: null },
          },
          distinct: ['storeId'],
          select: { id: true, role: true, storeId: true },
        });
        for (const user of users) {
          await runOpsAutomation({ id: user.id, role: user.role, storeId: user.storeId });
        }
      });
    })
  );

  // Daily at 01:30 server time -> recompute stale lead scores
  tasks.push(
    cron.schedule('30 1 * * *', async () => {
      await withDistributedLock('cron:nightly-reconcile', 55 * 60_000, async () => {
        await runNightlyLeadScoreBackfill(500);
        await runNightlySalesSummaryReconcile();
      });
    })
  );
}
