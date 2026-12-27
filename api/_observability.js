// Shared observability, caching, pagination, timeout, and resilience helpers.
// Prefixed with '_' so Vercel treats this as a helper module, NOT a serverless function.
const crypto = require('node:crypto');

const LATENCY_WINDOW = 200;
const latencySamples = new Map();
const circuitBreakers = new Map();

function getTraceContext(req, res) {
  const reqIdHeader = req.headers?.['x-request-id'];
  const traceHeader = req.headers?.['x-trace-id'];
  const traceparent = String(req.headers?.traceparent || '');
  const tpParts = traceparent.split('-');
  const requestId = reqIdHeader ? String(reqIdHeader).slice(0, 64) : crypto.randomUUID();
  const traceId = traceHeader
    ? String(traceHeader).slice(0, 64)
    : (tpParts.length === 4 && tpParts[1].length === 32 ? tpParts[1] : crypto.randomBytes(16).toString('hex'));

  if (res && typeof res.setHeader === 'function') {
    res.setHeader('X-Request-Id', requestId);
    res.setHeader('X-Trace-Id', traceId);
  }
  return { requestId, traceId, startedAt: Date.now() };
}

function recordLatency(bucket, durationMs) {
  const arr = latencySamples.get(bucket) || [];
  arr.push(durationMs);
  if (arr.length > LATENCY_WINDOW) arr.shift();
  latencySamples.set(bucket, arr);
}

function getLatencyStats(bucket) {
  const arr = latencySamples.get(bucket) || [];
  if (!arr.length) return { count: 0, p50Ms: 0, p95Ms: 0 };
  const sorted = [...arr].sort((a, b) => a - b);
  const pct = (p) => sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
  return { count: sorted.length, p50Ms: pct(50), p95Ms: pct(95) };
}

// Structured JSON logger — NEVER pass secrets, passwords, OTPs, emails, phones, or raw bodies.
function logEvent({ level = 'info', route, action, trace, role, status, durationMs, error, meta }) {
  const dur = durationMs !== undefined ? durationMs : (trace ? Date.now() - trace.startedAt : 0);
  const bucket = action ? `${route}:${action}` : route;
  if (status && status < 500 && bucket) recordLatency(bucket, dur);
  const stats = bucket ? getLatencyStats(bucket) : null;
  const entry = {
    ts: new Date().toISOString(),
    level,
    route,
    action: action || undefined,
    requestId: trace?.requestId,
    traceId: trace?.traceId,
    role: role || undefined,
    status: status || undefined,
    durationMs: dur,
    p95Ms: stats?.count ? stats.p95Ms : undefined,
    error: error ? String(error).slice(0, 200) : undefined,
    meta: meta || undefined,
  };
  if (process.env.NODE_ENV !== 'test' && process.env.QUIET_LOGS !== 'true') {
    const line = JSON.stringify(entry);
    if (level === 'error') console.error(line);
    else console.log(line);
  }
  return entry;
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error(`Request timed out after ${timeoutMs}ms`)), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: options.signal || controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function callWithResilience(serviceName, fn, { retries = 2, baseDelayMs = 200, failureThreshold = 5, resetMs = 30000 } = {}) {
  const now = Date.now();
  const state = circuitBreakers.get(serviceName) || { failures: 0, openUntil: 0 };
  if (state.openUntil > now) {
    const err = new Error(`Circuit breaker open for ${serviceName}; retry after ${Math.ceil((state.openUntil - now) / 1000)}s`);
    err.circuitOpen = true;
    throw err;
  }

  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const result = await fn();
      circuitBreakers.set(serviceName, { failures: 0, openUntil: 0 });
      return result;
    } catch (err) {
      lastErr = err;
      const isRetryable = !err.noRetry && (err.name === 'AbortError' || /timeout|ECONN|network|5\d\d/i.test(String(err.message || '')));
      if (attempt < retries && isRetryable) {
        const delay = baseDelayMs * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }
      break;
    }
  }

  const nextFailures = state.failures + 1;
  circuitBreakers.set(serviceName, {
    failures: nextFailures,
    openUntil: nextFailures >= failureThreshold ? Date.now() + resetMs : 0,
  });
  throw lastErr;
}

function respondWithETag(req, res, payload, cacheControl = 'private, max-age=0, must-revalidate') {
  const bodyStr = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const etag = `W/"${crypto.createHash('sha256').update(bodyStr).digest('hex').slice(0, 16)}"`;
  res.setHeader('ETag', etag);
  res.setHeader('Cache-Control', cacheControl);
  if (req.headers?.['if-none-match'] === etag) {
    return res.status(304).end();
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (typeof res.send === 'function') return res.status(200).send(bodyStr);
  return res.status(200).json(typeof payload === 'string' ? JSON.parse(payload) : payload);
}

function parsePagination(query = {}, defaultLimit = 50, maxLimit = 200) {
  const rawPage = Number(query.page || 1);
  const rawLimit = Number(query.limit || defaultLimit);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(Math.floor(rawLimit), maxLimit) : defaultLimit;
  const offset = (page - 1) * limit;
  return { page, limit, offset, requested: Boolean(query.page || query.limit) };
}

function paginateArray(items, pagination) {
  const list = Array.isArray(items) ? items : [];
  const total = list.length;
  const slice = pagination.requested ? list.slice(pagination.offset, pagination.offset + pagination.limit) : list;
  const totalPages = Math.max(1, Math.ceil(total / pagination.limit));
  return {
    items: slice,
    pagination: {
      page: pagination.page,
      limit: pagination.requested ? pagination.limit : total || pagination.limit,
      total,
      totalPages: pagination.requested ? totalPages : 1,
      hasMore: pagination.requested ? pagination.offset + slice.length < total : false,
    },
  };
}

function getIdempotencyKey(req, body = {}) {
  const raw = req.headers?.['idempotency-key'] || req.headers?.['x-idempotency-key'] || body?.idempotencyKey || '';
  const clean = String(raw).trim().replace(/[^a-zA-Z0-9._:-]/g, '').slice(0, 128);
  return clean || null;
}

module.exports = {
  getTraceContext,
  recordLatency,
  getLatencyStats,
  logEvent,
  fetchWithTimeout,
  callWithResilience,
  respondWithETag,
  parsePagination,
  paginateArray,
  getIdempotencyKey,
  _resetCircuitBreakers: () => circuitBreakers.clear(),
  _resetLatencyStats: () => latencySamples.clear(),
};
