import { NextResponse } from "next/server";

interface BucketEntry {
  timestamps: number[];
}

const globalForRateLimit = globalThis as unknown as {
  __inundationRateBuckets?: Map<string, BucketEntry>;
};

const buckets =
  globalForRateLimit.__inundationRateBuckets ?? new Map<string, BucketEntry>();
globalForRateLimit.__inundationRateBuckets = buckets;

/**
 * Consumes one token from an in-memory sliding-window rate limiter.
 */
export function consumeRateLimit(
  key: string,
  maxRequests = 12,
  windowMs = 60_000
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;

  const entry = buckets.get(key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);

  if (entry.timestamps.length >= maxRequests) {
    const oldest = entry.timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, entry);
    return { allowed: false, retryAfterSec };
  }

  entry.timestamps.push(now);
  buckets.set(key, entry);
  return { allowed: true, retryAfterSec: 0 };
}

/**
 * Sliding-window rate limiter keyed by authenticated userId + route.
 * Protects AI and admin endpoints against request floods and quota exhaustion.
 */
export function checkRateLimit(
  userId: string,
  routeKey: string,
  maxRequests = 12,
  windowMs = 60_000
): NextResponse | null {
  const { allowed, retryAfterSec } = consumeRateLimit(
    `${userId}:${routeKey}`,
    maxRequests,
    windowMs
  );

  if (!allowed) {
    return NextResponse.json(
      {
        error: `Rate limit reached for ${routeKey}. Please wait ${retryAfterSec}s before trying again.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(retryAfterSec) },
      }
    );
  }

  return null;
}
