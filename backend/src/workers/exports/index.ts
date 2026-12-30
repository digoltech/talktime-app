import { connectToDatabase, prisma } from '../../configs/database';
import { runBackgroundQueueTick } from '../../services/backgroundQueueService';
import { processQueuedExportJobs } from '../../services/exportJobService';
import { registerAllQueueHandlers } from '../../services/queueHandlers';

const POLL_INTERVAL_MS = 4000;
const BATCH_SIZE = 8;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function runExportWorker() {
  await connectToDatabase();
  registerAllQueueHandlers();
  console.info('📦 Export worker started');

  while (true) {
    try {
      await runBackgroundQueueTick({ maxJobs: BATCH_SIZE, queue: 'EXPORTS' });
      await processQueuedExportJobs(BATCH_SIZE);
    } catch (error) {
      console.error('[export-worker.loop-error]', error);
      await sleep(5000);
    }
    await sleep(POLL_INTERVAL_MS);
  }
}

const gracefulShutdown = async (signal: string) => {
  console.info(`\n⚠️ ${signal} received. Stopping export worker...`);
  try {
    await prisma.$disconnect();
  } finally {
    process.exit(0);
  }
};

process.on('SIGTERM', () => {
  void gracefulShutdown('SIGTERM');
});
process.on('SIGINT', () => {
  void gracefulShutdown('SIGINT');
});

runExportWorker().catch(async (error) => {
  console.error('[export-worker.fatal]', error);
  await prisma.$disconnect();
  process.exit(1);
});
