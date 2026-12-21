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
 * Sliding-window rate limiter keyed by authenticated userId + route.
 * Protects AI endpoints against request floods and quota exhaustion.
 */
export function checkRateLimit(
  userId: string,
  routeKey: string,
  maxRequests = 12,
  windowMs = 60_000
): NextResponse | null {
  const key = `${userId}:${routeKey}`;
  const now = Date.now();
  const cutoff = now - windowMs;

  const entry = buckets.get(key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);

  if (entry.timestamps.length >= maxRequests) {
    const oldest = entry.timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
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

  entry.timestamps.push(now);
  buckets.set(key, entry);
  return null;
}
