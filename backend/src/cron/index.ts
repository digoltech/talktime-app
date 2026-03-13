import cron, { ScheduledTask } from 'node-cron';

import { processMissedFollowUps } from './followUpCron';
import { processScheduledNotifications } from './notificationCron';
import { runNightlyLeadScoreBackfill } from '../services/crm/leadScoringService';
import { prisma } from '../configs/database';
import { runOpsAutomation } from '../services/opsService';
import {
  processPendingSalesSummaryRefreshTasks,
  runNightlySalesSummaryReconcile,
} from '../services/salesSummaryService';

let tasks: ScheduledTask[] = [];

export function stopCrons() {
    tasks.forEach(task => task.stop());
    tasks = [];
}

export function startCrons() {
  // Every minute → reminders
  tasks.push(cron.schedule('* * * * *', async () => {
    await processScheduledNotifications();
    await processPendingSalesSummaryRefreshTasks(120);
  }));

  // Every 10 minutes → missed follow-ups
  tasks.push(cron.schedule('*/10 * * * *', async () => {
    await processMissedFollowUps();
  }));

  tasks.push(cron.schedule('*/30 * * * *', async () => {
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
  }));

  // Daily at 01:30 server time -> recompute stale lead scores
  tasks.push(cron.schedule('30 1 * * *', async () => {
    await runNightlyLeadScoreBackfill(500);
    await runNightlySalesSummaryReconcile();
  }));
}
