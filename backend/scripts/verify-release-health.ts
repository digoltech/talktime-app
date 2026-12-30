export interface ReleaseHealthPayload {
  metrics?: {
    circuitBreakers?: { name: string; state: string }[];
    overallLatency?: { p95?: number; sampleSize?: number };
    status?: string;
    success?: boolean;
  };
  ready?: {
    database?: string;
    status?: string;
    success?: boolean;
  };
}

export interface ReleaseGateEvaluation {
  healthy: boolean;
  reasons: string[];
  rollbackRecommended: boolean;
}

export function evaluateReleaseHealth(
  payload: ReleaseHealthPayload,
  maxP95Ms = 1500
): ReleaseGateEvaluation {
  const reasons: string[] = [];

  if (!payload.ready?.success || payload.ready.database !== 'connected') {
    reasons.push('Readiness probe failed or database is disconnected.');
  }

  if (!payload.metrics?.success || payload.metrics.status !== 'healthy') {
    reasons.push('Metrics endpoint reported unhealthy state.');
  }

  const p95 = Number(payload.metrics?.overallLatency?.p95 ?? 0);
  const sampleSize = Number(payload.metrics?.overallLatency?.sampleSize ?? 0);
  if (sampleSize > 0 && p95 > maxP95Ms) {
    reasons.push(`p95 latency (${p95}ms) exceeded threshold (${maxP95Ms}ms).`);
  }

  const openBreakers = (payload.metrics?.circuitBreakers ?? []).filter((b) => b.state === 'OPEN');
  if (openBreakers.length > 0) {
    reasons.push(`Open circuit breakers detected: ${openBreakers.map((b) => b.name).join(', ')}`);
  }

  const healthy = reasons.length === 0;
  return {
    healthy,
    reasons,
    rollbackRecommended: !healthy,
  };
}

export async function checkRemoteReleaseHealth(options?: {
  baseUrl?: string;
  fetcher?: typeof fetch;
  maxP95Ms?: number;
  retries?: number;
  retryDelayMs?: number;
}): Promise<ReleaseGateEvaluation> {
  const baseUrl = (options?.baseUrl ?? process.env.RELEASE_HEALTH_URL ?? '').replace(/\/+$/, '');
  if (!baseUrl) {
    throw new Error('RELEASE_HEALTH_URL is required to probe a live release.');
  }

  const fetcher = options?.fetcher ?? fetch;
  const retries = Math.max(1, options?.retries ?? 3);
  const retryDelayMs = options?.retryDelayMs ?? 3000;
  const maxP95Ms = options?.maxP95Ms ?? Number(process.env.RELEASE_MAX_P95_MS || 1500);

  let lastEvaluation: ReleaseGateEvaluation = {
    healthy: false,
    reasons: ['Release health checks did not complete.'],
    rollbackRecommended: true,
  };

  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      const [readyRes, metricsRes] = await Promise.all([
        fetcher(`${baseUrl}/api/v1/health/ready`),
        fetcher(`${baseUrl}/api/v1/health/metrics`),
      ]);
      const ready = readyRes.ok
        ? ((await readyRes.json()) as ReleaseHealthPayload['ready'])
        : undefined;
      const metrics = metricsRes.ok
        ? ((await metricsRes.json()) as ReleaseHealthPayload['metrics'])
        : undefined;

      lastEvaluation = evaluateReleaseHealth({ metrics, ready }, maxP95Ms);
      if (lastEvaluation.healthy) {
        return lastEvaluation;
      }
    } catch (error) {
      lastEvaluation = {
        healthy: false,
        reasons: [error instanceof Error ? error.message : String(error)],
        rollbackRecommended: true,
      };
    }

    if (attempt < retries) {
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
    }
  }

  return lastEvaluation;
}

if (
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1]?.includes('verify-release-health')
) {
  void (async () => {
    try {
      const result = await checkRemoteReleaseHealth();
      console.info(JSON.stringify({ event: 'release_health_gate', ...result }));
      if (!result.healthy) {
        process.exit(1);
      }
    } catch (error) {
      console.error(
        JSON.stringify({
          error: (error as Error).message,
          event: 'release_health_gate_error',
          rollbackRecommended: true,
        })
      );
      process.exit(1);
    }
  })();
}
