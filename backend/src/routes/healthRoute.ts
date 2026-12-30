import { Router, type Request, type Response } from 'express';

import { prisma } from '../configs/database';
import {
  getOverallLatencySnapshot,
  getPercentileSnapshot,
  getPrometheusMetrics,
} from '../services/metricsService';

const router = Router();

/**
 * Basic health check - always returns healthy if server is running
 */
router.get('/', (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    status: 'healthy',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

/**
 * Readiness probe - checks database connectivity
 */
router.get('/ready', async (_req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      success: true,
      status: 'ready',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(503).json({
      success: false,
      status: 'not ready',
      database: 'disconnected',
      error: (error as Error).message,
      timestamp: new Date().toISOString(),
    });
  }
});

/**
 * Liveness probe - lightweight check for container orchestration
 */
router.get('/live', (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    status: 'alive',
    timestamp: new Date().toISOString(),
  });
});

/**
 * Detailed health metrics (for internal monitoring only)
 */
router.get('/metrics', async (_req: Request, res: Response) => {
  const memUsage = process.memoryUsage();

  res.status(200).json({
    success: true,
    status: 'healthy',
    uptime: process.uptime(),
    memory: {
      heapUsed: Math.round(memUsage.heapUsed / 1024 / 1024) + ' MB',
      heapTotal: Math.round(memUsage.heapTotal / 1024 / 1024) + ' MB',
      rss: Math.round(memUsage.rss / 1024 / 1024) + ' MB',
    },
    nodeVersion: process.version,
    overallLatency: getOverallLatencySnapshot(),
    latency: getPercentileSnapshot(),
    timestamp: new Date().toISOString(),
  });
});

router.get('/metrics/prom', (_req: Request, res: Response) => {
  void (async () => {
    const exportStatus = await prisma.exportJob.groupBy({
      by: ['status'],
      _count: { _all: true },
    });
    const statusLines = exportStatus.map(
      (row) => `export_jobs_total{status="${row.status}"} ${row._count._all}`
    );
    const content = [
      getPrometheusMetrics(),
      '# HELP export_jobs_total Export jobs by status',
      '# TYPE export_jobs_total gauge',
      ...statusLines,
    ].join('\n');
    res.setHeader('Content-Type', 'text/plain; version=0.0.4');
    res.status(200).send(content);
  })().catch((error) => {
    res.status(500).send(`# metrics error: ${(error as Error).message}`);
  });
});

export default router;
