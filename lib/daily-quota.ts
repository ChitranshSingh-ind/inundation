import { NextResponse } from "next/server";
import { Prisma, type UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const DEFAULT_DAILY_AI_LIMIT = 15;
const RESERVATION_TTL_MS = 2 * 60 * 1000;

export const AI_QUOTA_ROUTES = [
  "/api/analyze",
  "/api/generate-test",
  "/api/grade",
  "/api/predict",
  "/api/schedule/auto-generate",
] as const;

export function getDailyAiLimit(): number {
  const raw = Number(process.env.DAILY_AI_LIMIT);
  if (Number.isFinite(raw) && raw >= 1) {
    return Math.min(1_000, Math.floor(raw));
  }
  return DEFAULT_DAILY_AI_LIMIT;
}

export interface DailyQuotaStatus {
  used: number;
  limit: number;
  remaining: number | null;
  exempt: boolean;
  resetsAt: string;
}

function getUtcDayBounds(now = new Date()): { start: Date; nextReset: Date } {
  const start = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0)
  );
  const nextReset = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start, nextReset };
}

export function isQuotaExemptUser(user: {
  role: UserRole;
  quotaExempt: boolean;
  email: string;
}): boolean {
  if (user.role === "ADMIN") return true;
  if (user.quotaExempt) return true;
  const auditorEmail = process.env.AUDITOR_EMAIL?.trim().toLowerCase();
  if (auditorEmail && user.email.trim().toLowerCase() === auditorEmail) {
    return true;
  }
  return false;
}

export async function getDailyQuotaStatus(userId: string): Promise<DailyQuotaStatus> {
  const limit = getDailyAiLimit();
  const { start, nextReset } = getUtcDayBounds();

  const [user, used] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, quotaExempt: true, email: true },
    }),
    prisma.aiUsageLog.count({
      where: {
        userId,
        status: "OK",
        route: { in: [...AI_QUOTA_ROUTES] },
        createdAt: { gte: start },
      },
    }),
  ]);

  const exempt = user ? isQuotaExemptUser(user) : false;
  return {
    used,
    limit,
    remaining: exempt ? null : Math.max(0, limit - used),
    exempt,
    resetsAt: nextReset.toISOString(),
  };
}

export type QuotaReservationResult =
  | { allowed: true; release: () => Promise<void>; errorResponse?: never }
  | { allowed: false; release?: never; errorResponse: NextResponse };

/**
 * Atomically reserves one daily AI quota slot using a Serializable transaction
 * over completed (`status: "OK"`) and active in-flight (`status: "PENDING"`, < 2 min)
 * usage logs so concurrent requests cannot overshoot the daily limit.
 * Always call `release()` in a `finally` block once the request finishes.
 */
export async function reserveDailyQuota(
  userId: string,
  route: string
): Promise<QuotaReservationResult> {
  const limit = getDailyAiLimit();
  const now = new Date();
  const { start, nextReset } = getUtcDayBounds(now);
  const activePendingSince = new Date(now.getTime() - RESERVATION_TTL_MS);

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, quotaExempt: true, email: true },
  });
  if (user && isQuotaExemptUser(user)) {
    return { allowed: true, release: async () => {} };
  }

  let reservationId: string | null = null;
  let blockedUsed = 0;

  try {
    reservationId = await prisma.$transaction(
      async (tx) => {
        const count = await tx.aiUsageLog.count({
          where: {
            userId,
            route: { in: [...AI_QUOTA_ROUTES] },
            OR: [
              { status: "OK", createdAt: { gte: start } },
              { status: "PENDING", createdAt: { gte: activePendingSince } },
            ],
          },
        });
        if (count >= limit) {
          blockedUsed = count;
          return null;
        }
        const row = await tx.aiUsageLog.create({
          data: {
            userId,
            route,
            model: "quota-reservation",
            status: "PENDING",
            latencyMs: 0,
          },
          select: { id: true },
        });
        return row.id;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
  } catch (err) {
    // On serialization conflict, fall back to a read-only check so transient collisions fail closed safely
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2034") {
      return {
        allowed: false,
        errorResponse: NextResponse.json(
          { error: "Too many simultaneous AI requests. Please wait a second and retry." },
          { status: 429 }
        ),
      };
    }
    throw err;
  }

  if (!reservationId) {
    return {
      allowed: false,
      errorResponse: NextResponse.json(
        {
          error: `Daily limit reached (${blockedUsed}/${limit} AI study actions used today). Your limit resets at midnight UTC.`,
          quota: {
            used: blockedUsed,
            limit,
            remaining: 0,
            exempt: false,
            resetsAt: nextReset.toISOString(),
          },
        },
        { status: 429 }
      ),
    };
  }

  const idToDelete = reservationId;
  let released = false;
  return {
    allowed: true,
    release: async () => {
      if (released) return;
      released = true;
      await prisma.aiUsageLog.deleteMany({ where: { id: idToDelete } }).catch(() => {});
    },
  };
}

/** Simple non-reserving quota check kept for read-only callers. */
export async function checkDailyQuota(userId: string): Promise<NextResponse | null> {
  const status = await getDailyQuotaStatus(userId);
  if (status.exempt || status.used < status.limit) {
    return null;
  }
  return NextResponse.json(
    {
      error: `Daily limit reached (${status.used}/${status.limit} AI study actions used today). Your limit resets at midnight UTC.`,
      quota: status,
    },
    { status: 429 }
  );
}
