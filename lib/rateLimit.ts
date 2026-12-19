import type { Request, RequestHandler } from 'express';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

export interface RateLimiter {
  check(key: string): RateLimitResult;
  keyOf(req: Request): string;
  size(): number;
}

interface RateLimiterOptions {
  windowMs: number;
  max: number;
  /** Which bucket a request counts against. Defaults to the client IP. */
  keyOf?: (req: Request) => string;
  now?: () => number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

/**
 * Fixed-window, in-memory counter. Good enough for a single server instance;
 * counts reset when the process restarts.
 */
export function createRateLimiter({
  windowMs,
  max,
  keyOf = (req) => req.ip || 'unknown',
  now = Date.now,
}: RateLimiterOptions): RateLimiter {
  const buckets = new Map<string, Bucket>();

  function sweep(t: number) {
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= t) buckets.delete(key);
    }
  }

  return {
    keyOf,
    size: () => buckets.size,
    check(key) {
      const t = now();
      sweep(t);

      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = { count: 0, resetAt: t + windowMs };
        buckets.set(key, bucket);
      }

      const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - t) / 1000));
      if (bucket.count >= max) {
        return { allowed: false, remaining: 0, retryAfterSec };
      }
      bucket.count += 1;
      return { allowed: true, remaining: max - bucket.count, retryAfterSec };
    },
  };
}

/**
 * Checks each limiter in order. A request blocked by one limiter is not
 * counted against the ones after it.
 */
export function rateLimit(limiters: RateLimiter[]): RequestHandler {
  return (req, res, next) => {
    for (const limiter of limiters) {
      const result = limiter.check(limiter.keyOf(req));
      if (!result.allowed) {
        res.setHeader('Retry-After', String(result.retryAfterSec));
        res.status(429).json({
          error: `Çok fazla istek gönderildi. Lütfen ${result.retryAfterSec} saniye sonra tekrar deneyin.`,
        });
        return;
      }
    }
    next();
  };
}
