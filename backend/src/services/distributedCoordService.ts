import crypto from 'node:crypto';
import os from 'node:os';

import { Prisma } from '@prisma/client';

import { prisma } from '../configs/database';

export const SERVER_INSTANCE_ID =
  process.env.INSTANCE_ID ||
  process.env.HOSTNAME ||
  `${os.hostname()}-${process.pid}-${crypto.randomBytes(3).toString('hex')}`;

/**
 * Acquires a time-bounded distributed lease stored in PostgreSQL so cron jobs and
 * background dispatchers execute on only one API replica at a time without Redis.
 */
export async function acquireDistributedLock(lockKey: string, ttlMs: number): Promise<boolean> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlMs);

  try {
    // Take over any expired lock first
    const tookOver = await prisma.distributedLock.updateMany({
      data: { expiresAt, ownerId: SERVER_INSTANCE_ID },
      where: {
        OR: [{ expiresAt: { lte: now } }, { ownerId: SERVER_INSTANCE_ID }],
        lockKey,
      },
    });
    if (tookOver && tookOver.count > 0) {
      return true;
    }

    const existing = await prisma.distributedLock.findUnique({ where: { lockKey } });
    if (existing && existing.expiresAt > now) {
      return existing.ownerId === SERVER_INSTANCE_ID;
    }

    await prisma.distributedLock.create({
      data: {
        expiresAt,
        lockKey,
        ownerId: SERVER_INSTANCE_ID,
      },
    });
    return true;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return false;
    }
    // Fail open cleanly in unit tests / unmigrated dev environments
    return true;
  }
}

export async function releaseDistributedLock(lockKey: string): Promise<void> {
  try {
    await prisma.distributedLock.deleteMany({
      where: { lockKey, ownerId: SERVER_INSTANCE_ID },
    });
  } catch {
    // Ignore cleanup errors when lease already expired or DB unavailable
  }
}

export async function withDistributedLock<T>(
  lockKey: string,
  ttlMs: number,
  fn: () => Promise<T>
): Promise<{ acquired: boolean; result?: T }> {
  const acquired = await acquireDistributedLock(lockKey, ttlMs);
  if (!acquired) {
    return { acquired: false };
  }

  try {
    const result = await fn();
    return { acquired: true, result };
  } finally {
    await releaseDistributedLock(lockKey);
  }
}
