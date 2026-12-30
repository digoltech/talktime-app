import { dispatchGupShupMessages } from '../workers/gupshup/gupshupDispatcher';
import { dispatchPushNotifications } from '../workers/notifications/pushDispatcher';

import { registerQueueHandler } from './backgroundQueueService';
import { processExportJobById } from './exportJobService';
import sendEmail from './sendEmail';

let registered = false;

export function registerAllQueueHandlers() {
  if (registered) return;
  registered = true;

  registerQueueHandler('EXPORTS', 'PROCESS_EXPORT', async (payload) => {
    const jobId = Number(payload.jobId);
    if (!Number.isFinite(jobId) || jobId < 1) {
      throw new Error('Invalid export jobId in queue payload');
    }
    await processExportJobById(jobId);
  });

  registerQueueHandler('MESSAGES', 'DISPATCH_WHATSAPP', async () => {
    await dispatchGupShupMessages();
  });

  registerQueueHandler('EMAILS', 'SEND_EMAIL', async (payload) => {
    const email = String(payload.email || '').trim();
    const subject = String(payload.subject || '').trim();
    const htmlContent = String(payload.htmlContent || '');
    if (!email || !subject) {
      throw new Error('Missing email or subject in EMAILS queue payload');
    }
    await sendEmail(email, subject, htmlContent);
  });

  registerQueueHandler('NOTIFICATIONS', 'PROCESS_DELIVERIES', async () => {
    await dispatchPushNotifications();
  });
}
