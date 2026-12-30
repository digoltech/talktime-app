interface RequestSample {
  durationMs: number;
  method: string;
  route: string;
  statusCode: number;
  timestamp: number;
}

const MAX_SAMPLES_PER_ROUTE = 500;
const samplesByRoute = new Map<string, RequestSample[]>();
const requestCountByRoute = new Map<string, number>();
const dashboardCacheCounters = {
  hit: 0,
  miss: 0,
};

const bucketBounds = [25, 50, 100, 200, 300, 500, 1000, 2000, 5000] as const;
const histogramByRoute = new Map<string, number[]>();

const percentile = (values: number[], p: number) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((p / 100) * sorted.length)));
  return sorted.at(idx) ?? 0;
};

const keyOf = (method: string, route: string) => `${method.toUpperCase()} ${route}`;

export const recordRequestMetric = (sample: RequestSample) => {
  const key = keyOf(sample.method, sample.route);
  requestCountByRoute.set(key, (requestCountByRoute.get(key) || 0) + 1);

  const list = samplesByRoute.get(key) || [];
  list.push(sample);
  if (list.length > MAX_SAMPLES_PER_ROUTE) {
    list.shift();
  }
  samplesByRoute.set(key, list);

  const buckets = histogramByRoute.get(key) || new Array(bucketBounds.length + 1).fill(0);
  const index = bucketBounds.findIndex((bound) => sample.durationMs <= bound);
  if (index >= 0) {
    buckets.splice(index, 1, (buckets.at(index) ?? 0) + 1);
  } else {
    buckets[bucketBounds.length] += 1;
  }
  histogramByRoute.set(key, buckets);
};

export const incrementDashboardCacheHit = () => {
  dashboardCacheCounters.hit += 1;
};

export const incrementDashboardCacheMiss = () => {
  dashboardCacheCounters.miss += 1;
};

export const getPercentileSnapshot = () =>
  Array.from(samplesByRoute.entries()).map(([routeKey, samples]) => {
    const durations = samples.map((sample) => sample.durationMs);
    return {
      p50: percentile(durations, 50),
      p95: percentile(durations, 95),
      p99: percentile(durations, 99),
      routeKey,
      sampleSize: samples.length,
    };
  });

export const getRouteP95 = (method: string, route: string): number | null => {
  const samples = samplesByRoute.get(`${method} ${route}`);
  if (!samples || samples.length === 0) return null;
  return percentile(
    samples.map((sample) => sample.durationMs),
    95
  );
};

export const getOverallLatencySnapshot = () => {
  const durations = Array.from(samplesByRoute.values()).flatMap((samples) =>
    samples.map((sample) => sample.durationMs)
  );
  return {
    p50: percentile(durations, 50),
    p95: percentile(durations, 95),
    p99: percentile(durations, 99),
    sampleSize: durations.length,
  };
};

export const getPrometheusMetrics = () => {
  const lines: string[] = [];
  lines.push('# HELP http_requests_total Total HTTP requests');
  lines.push('# TYPE http_requests_total counter');
  for (const [routeKey, count] of requestCountByRoute.entries()) {
    const [method, ...routeParts] = routeKey.split(' ');
    const route = routeParts.join(' ');
    lines.push(`http_requests_total{method="${method}",route="${route}"} ${count}`);
  }

  lines.push('# HELP http_request_duration_ms Request duration histogram buckets');
  lines.push('# TYPE http_request_duration_ms histogram');
  for (const [routeKey, buckets] of histogramByRoute.entries()) {
    const [method, ...routeParts] = routeKey.split(' ');
    const route = routeParts.join(' ');
    for (let i = 0; i < bucketBounds.length; i += 1) {
      lines.push(
        `http_request_duration_ms_bucket{method="${method}",route="${route}",le="${bucketBounds.at(i)}"} ${buckets.at(i) || 0}`
      );
    }
    lines.push(
      `http_request_duration_ms_bucket{method="${method}",route="${route}",le="+Inf"} ${buckets[bucketBounds.length] || 0}`
    );
  }

  lines.push('# HELP dashboard_cache_events_total Dashboard cache hits/misses');
  lines.push('# TYPE dashboard_cache_events_total counter');
  lines.push(`dashboard_cache_events_total{event="hit"} ${dashboardCacheCounters.hit}`);
  lines.push(`dashboard_cache_events_total{event="miss"} ${dashboardCacheCounters.miss}`);

  return lines.join('\n');
};
