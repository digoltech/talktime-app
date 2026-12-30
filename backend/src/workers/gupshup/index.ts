/**
 * GupShup Worker Entry Point
 * Polls for pending messages and durable background message jobs
 */

import { runBackgroundQueueTick } from '../../services/backgroundQueueService';
import { registerAllQueueHandlers } from '../../services/queueHandlers';

import { dispatchGupShupMessages } from './gupshupDispatcher';

const POLL_INTERVAL_MS = 5000; // Poll every 5 seconds

async function runGupShupWorker() {
  registerAllQueueHandlers();
  console.info('📱 GupShup worker started');

  while (true) {
    try {
      await runBackgroundQueueTick({ maxJobs: 10, queue: 'MESSAGES' });
      const result = await dispatchGupShupMessages();

      if (result.total > 0) {
        console.info(
          `📱 GupShup batch: ${result.sent}/${result.total} sent, ${result.failed} failed`
        );
      }
    } catch (err) {
      console.error('GupShup worker error:', err);
    }

    // Wait before next poll
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }
}

// Export for potential external control
export { runGupShupWorker };

// Check if running as main entry point
const isMainModule = process.argv[1]?.includes('gupshup');
if (isMainModule) {
  runGupShupWorker().catch((err) => {
    console.error('Fatal GupShup worker error:', err);
    process.exit(1);
  });
}
