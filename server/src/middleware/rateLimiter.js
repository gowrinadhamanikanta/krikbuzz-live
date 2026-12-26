/**
 * Sliding-window per-user rate limiter.
 * Default: 5 messages per 10 seconds per user (PDF requirement).
 */
export function createUserRateLimiter({ maxRequests = 5, windowMs = 10_000 } = {}) {
  const buckets = new Map();

  return function rateLimitMiddleware(req, res, next) {
    const key = req.user?.id || req.ip || 'anonymous';
    const now = Date.now();
    const windowStart = now - windowMs;

    const history = (buckets.get(key) || []).filter((ts) => ts > windowStart);

    if (history.length >= maxRequests) {
      const oldest = history[0];
      const retryAfterMs = Math.max(250, oldest + windowMs - now);
      const retryAfterSeconds = Math.ceil(retryAfterMs / 1000);
      res.setHeader('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({
        error: `Rate limit exceeded. Maximum ${maxRequests} messages per ${windowMs / 1000} seconds.`,
        retryAfterSeconds,
      });
    }

    history.push(now);
    buckets.set(key, history);
    return next();
  };
}
