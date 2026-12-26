import { NextResponse } from "next/server";

interface BucketEntry {
  timestamps: number[];
  expiresAt: number;
}

const MAX_BUCKETS = 5_000;
const CLEANUP_INTERVAL_MS = 60_000;

const globalForRateLimit = globalThis as unknown as {
  __inundationRateBuckets?: Map<string, BucketEntry>;
  __inundationLastCleanup?: number;
};

const buckets =
  globalForRateLimit.__inundationRateBuckets ?? new Map<string, BucketEntry>();
globalForRateLimit.__inundationRateBuckets = buckets;

function pruneExpiredBuckets(now: number) {
  const lastCleanup = globalForRateLimit.__inundationLastCleanup ?? 0;
  if (now - lastCleanup < CLEANUP_INTERVAL_MS && buckets.size < MAX_BUCKETS) {
    return;
  }
  globalForRateLimit.__inundationLastCleanup = now;

  for (const [key, entry] of buckets.entries()) {
    if (entry.expiresAt <= now) {
      buckets.delete(key);
    }
  }

  // Hard cap: evict oldest inserted keys if still above MAX_BUCKETS
  if (buckets.size >= MAX_BUCKETS) {
    const excess = buckets.size - MAX_BUCKETS + 1;
    let removed = 0;
    for (const key of buckets.keys()) {
      buckets.delete(key);
      removed += 1;
      if (removed >= excess) break;
    }
  }
}

/** Extracts best-effort client IP from reverse-proxy headers. */
export function getClientIp(headers: Headers): string {
  const cfIp = headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) return forwarded;
  return "unknown";
}

/**
 * Consumes one token from a bounded in-memory sliding-window rate limiter.
 */
export function consumeRateLimit(
  key: string,
  maxRequests = 12,
  windowMs = 60_000
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  pruneExpiredBuckets(now);

  const cutoff = now - windowMs;
  const entry = buckets.get(key) ?? { timestamps: [], expiresAt: now + windowMs };
  entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);

  if (entry.timestamps.length >= maxRequests) {
    const oldest = entry.timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    entry.expiresAt = oldest + windowMs;
    buckets.set(key, entry);
    return { allowed: false, retryAfterSec };
  }

  entry.timestamps.push(now);
  entry.expiresAt = now + windowMs;
  buckets.set(key, entry);
  return { allowed: true, retryAfterSec: 0 };
}

/**
 * Sliding-window rate limiter keyed by authenticated userId + route.
 * Protects AI, schedule, and admin endpoints against request floods.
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
