/**
 * WhatsApp Worker Entry Point
 * Polls for pending messages and dispatches them via Meta Cloud API
 * 
 * Similar pattern to the notification worker (workers/notifications/index.ts)
 */

import { dispatchWhatsAppMessages } from './whatsappDispatcher';

const POLL_INTERVAL_MS = 5000; // Poll every 5 seconds

async function runWhatsAppWorker() {
  console.info('📱 WhatsApp worker started');

  while (true) {
    try {
      const result = await dispatchWhatsAppMessages();

      if (result.total > 0) {
        console.info(
          `📱 WhatsApp batch: ${result.sent}/${result.total} sent, ${result.failed} failed`
        );
      }
    } catch (err) {
      console.error('WhatsApp worker error:', err);
    }

    // Wait before next poll
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }
}

// Export for potential external control
export { runWhatsAppWorker };

// Start the worker if this file is run directly
// In production, this would typically be started as a separate process
// For development/testing, you can import and call runWhatsAppWorker()

// Check if running as main entry point
const isMainModule = process.argv[1]?.includes('whatsapp');
if (isMainModule) {
  runWhatsAppWorker().catch((err) => {
    console.error('Fatal WhatsApp worker error:', err);
    process.exit(1);
  });
}
