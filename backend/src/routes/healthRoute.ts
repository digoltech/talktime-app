import { Router, type Request, type Response } from 'express';

import { prisma } from '../configs/database';
import { getRecentTraces, getTraceById } from '../observability/tracer';
import { SERVER_INSTANCE_ID } from '../services/distributedCoordService';
import {
  getOverallLatencySnapshot,
  getPercentileSnapshot,
  getPrometheusMetrics,
} from '../services/metricsService';
import { getAllCircuitBreakerSnapshots } from '../utils/circuitBreaker';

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
      instanceId: SERVER_INSTANCE_ID,
      statelessMode: 'postgresql-coordinated',
      circuitBreakers: getAllCircuitBreakerSnapshots(),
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
    instanceId: SERVER_INSTANCE_ID,
    statelessMode: 'postgresql-coordinated',
    overallLatency: getOverallLatencySnapshot(),
    circuitBreakers: getAllCircuitBreakerSnapshots(),
    latency: getPercentileSnapshot(),
    timestamp: new Date().toISOString(),
  });
});

/**
 * OpenTelemetry-style request trace inspector: shows step-by-step waterfall & slowest child span.
 */
router.get('/traces', (req: Request, res: Response) => {
  const limit = Number(req.query.limit || 25);
  const minDurationMs = Number(req.query.minDurationMs || 0);
  const traces = getRecentTraces({
    limit: Number.isFinite(limit) ? limit : 25,
    minDurationMs: Number.isFinite(minDurationMs) ? minDurationMs : 0,
  });

  res.status(200).json({
    success: true,
    instanceId: SERVER_INSTANCE_ID,
    count: traces.length,
    traces,
  });
});

router.get('/traces/:traceId', (req: Request, res: Response) => {
  const trace = getTraceById(String(req.params.traceId || ''));
  if (!trace) {
    res.status(404).json({ success: false, message: 'Trace not found in recent window' });
    return;
  }
  res.status(200).json({ success: true, trace });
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
