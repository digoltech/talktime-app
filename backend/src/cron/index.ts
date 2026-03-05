import cron, { ScheduledTask } from 'node-cron';

import { processMissedFollowUps } from './followUpCron';
import { processScheduledNotifications } from './notificationCron';
import { runNightlyLeadScoreBackfill } from '../services/crm/leadScoringService';
import {
  processPendingSalesSummaryRefreshTasks,
  runNightlySalesSummaryReconcile,
} from '../services/salesSummaryService';
import { processQueuedExportJobs } from '../services/exportJobService';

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
    await processQueuedExportJobs(8);
  }));

  // Every 10 minutes → missed follow-ups
  tasks.push(cron.schedule('*/10 * * * *', async () => {
    await processMissedFollowUps();
  }));

  // Daily at 01:30 server time -> recompute stale lead scores
  tasks.push(cron.schedule('30 1 * * *', async () => {
    await runNightlyLeadScoreBackfill(500);
    await runNightlySalesSummaryReconcile();
  }));
}
