const buckets = new Map();

/**
 * In-process sliding-window rate limiter protecting API routes, payment endpoints,
 * auth challenges, and messaging against automated abuse.
 */
export function checkRateLimit(key, { maxRequests = 120, windowMs = 60_000 } = {}) {
  const now = Date.now();
  const safeKey = String(key || 'anon');
  let entry = buckets.get(safeKey);

  if (!entry || now - entry.windowStart >= windowMs) {
    entry = { windowStart: now, count: 1 };
    buckets.set(safeKey, entry);
    if (buckets.size > 20_000) {
      // Bound memory even under high cardinality attack
      const cutoff = now - windowMs;
      for (const [k, v] of buckets.entries()) {
        if (v.windowStart < cutoff) buckets.delete(k);
        if (buckets.size <= 10_000) break;
      }
    }
    return { allowed: true, remaining: maxRequests - 1, resetInMs: windowMs };
  }

  entry.count += 1;
  if (entry.count > maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      resetInMs: Math.max(0, windowMs - (now - entry.windowStart))
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - entry.count),
    resetInMs: Math.max(0, windowMs - (now - entry.windowStart))
  };
}

export function resetRateLimitsForTests() {
  buckets.clear();
}
