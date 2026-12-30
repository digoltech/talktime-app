import { BackgroundJobStatus, Prisma } from '@prisma/client';

import { prisma } from '../configs/database';
import { withSpan } from '../observability/tracer';
import { logError, logInfo, logWarn } from '../utils/logger';

import { SERVER_INSTANCE_ID } from './distributedCoordService';

export type QueueName = 'EMAILS' | 'EXPORTS' | 'MESSAGES' | 'NOTIFICATIONS';

export interface EnqueueJobInput {
  jobType: string;
  maxAttempts?: number;
  payload: Record<string, unknown>;
  queue: QueueName;
  runAt?: Date;
}

export type JobHandler = (payload: Record<string, unknown>) => Promise<void>;

const handlerRegistry = new Map<string, JobHandler>();
const STALE_LOCK_MS = 5 * 60 * 1000;

export function registerQueueHandler(queue: QueueName, jobType: string, handler: JobHandler) {
  handlerRegistry.set(`${queue}:${jobType}`, handler);
}

export async function enqueueBackgroundJob(input: EnqueueJobInput) {
  return withSpan(
    `queue.enqueue.${input.queue}.${input.jobType}`,
    { queue: input.queue },
    async () => {
      const job = await prisma.backgroundJob.create({
        data: {
          jobType: input.jobType,
          maxAttempts: input.maxAttempts ?? 3,
          payload: input.payload as Prisma.InputJsonValue,
          queue: input.queue,
          runAt: input.runAt ?? new Date(),
          status: BackgroundJobStatus.QUEUED,
        },
      });

      logInfo('background_queue.enqueued', {
        instanceId: SERVER_INSTANCE_ID,
        jobId: job.id,
        jobType: job.jobType,
        queue: job.queue,
      });
      return job;
    }
  );
}

async function claimNextJob(queue?: QueueName) {
  const now = new Date();
  const staleBefore = new Date(now.getTime() - STALE_LOCK_MS);

  // Release crashed worker locks so stateless replicas recover seamlessly
  await prisma.backgroundJob.updateMany({
    data: { lockedAt: null, lockedBy: null, status: BackgroundJobStatus.QUEUED },
    where: {
      lockedAt: { lt: staleBefore },
      status: BackgroundJobStatus.PROCESSING,
    },
  });

  const candidates = await prisma.backgroundJob.findMany({
    orderBy: [{ runAt: 'asc' }, { createdAt: 'asc' }],
    take: 5,
    where: {
      ...(queue ? { queue } : {}),
      runAt: { lte: now },
      status: BackgroundJobStatus.QUEUED,
    },
  });

  for (const candidate of candidates) {
    const claimed = await prisma.backgroundJob.updateMany({
      data: {
        attempts: { increment: 1 },
        lockedAt: now,
        lockedBy: SERVER_INSTANCE_ID,
        status: BackgroundJobStatus.PROCESSING,
      },
      where: {
        id: candidate.id,
        status: BackgroundJobStatus.QUEUED,
      },
    });

    if (claimed.count > 0) {
      return { ...candidate, attempts: candidate.attempts + 1 };
    }
  }

  return null;
}

export async function processNextBackgroundJob(queue?: QueueName): Promise<boolean> {
  const job = await claimNextJob(queue);
  if (!job) return false;

  const handler = handlerRegistry.get(`${job.queue}:${job.jobType}`);
  if (!handler) {
    await prisma.backgroundJob.update({
      data: {
        lastError: `No handler registered for ${job.queue}:${job.jobType}`,
        lockedAt: null,
        lockedBy: null,
        status: BackgroundJobStatus.FAILED,
      },
      where: { id: job.id },
    });
    return true;
  }

  await withSpan(
    `queue.execute.${job.queue}.${job.jobType}`,
    { attempt: job.attempts, jobId: job.id, queue: job.queue },
    async () => {
      try {
        const payload =
          job.payload && typeof job.payload === 'object' && !Array.isArray(job.payload)
            ? (job.payload as Record<string, unknown>)
            : {};
        await handler(payload);

        await prisma.backgroundJob.update({
          data: {
            completedAt: new Date(),
            lastError: null,
            lockedAt: null,
            lockedBy: null,
            status: BackgroundJobStatus.COMPLETED,
          },
          where: { id: job.id },
        });
      } catch (error) {
        const errMsg = error instanceof Error ? error.message : String(error);
        const exhausted = job.attempts >= job.maxAttempts;
        const backoffMs = Math.min(300_000, 5_000 * 2 ** Math.max(0, job.attempts - 1));

        await prisma.backgroundJob.update({
          data: {
            lastError: errMsg,
            lockedAt: null,
            lockedBy: null,
            runAt: exhausted ? job.runAt : new Date(Date.now() + backoffMs),
            status: exhausted ? BackgroundJobStatus.FAILED : BackgroundJobStatus.QUEUED,
          },
          where: { id: job.id },
        });

        if (exhausted) {
          logError('background_queue.failed_permanently', {
            attempts: job.attempts,
            error: errMsg,
            jobId: job.id,
            jobType: job.jobType,
            queue: job.queue,
          });
        } else {
          logWarn('background_queue.retry_scheduled', {
            attempts: job.attempts,
            backoffMs,
            error: errMsg,
            jobId: job.id,
            jobType: job.jobType,
            queue: job.queue,
          });
        }
      }
    }
  );

  return true;
}

export async function runBackgroundQueueTick(options?: { maxJobs?: number; queue?: QueueName }) {
  const maxJobs = options?.maxJobs ?? 10;
  let processed = 0;

  while (processed < maxJobs) {
    const didWork = await processNextBackgroundJob(options?.queue);
    if (!didWork) break;
    processed += 1;
  }

  return processed;
}
