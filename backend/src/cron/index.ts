import cron, { ScheduledTask } from 'node-cron';

import { processMissedFollowUps } from './followUpCron';
import { processScheduledNotifications } from './notificationCron';

let tasks: ScheduledTask[] = [];

export function stopCrons() {
    tasks.forEach(task => task.stop());
    tasks = [];
}

export function startCrons() {
  // Every minute → reminders
  tasks.push(cron.schedule('* * * * *', async () => {
    await processScheduledNotifications();
  }));

  // Every 10 minutes → missed follow-ups
  tasks.push(cron.schedule('*/10 * * * *', async () => {
    await processMissedFollowUps();
  }));
}
