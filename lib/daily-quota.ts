import { NextResponse } from "next/server";
import type { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const DEFAULT_DAILY_AI_LIMIT = 15;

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

/**
 * Enforces the daily AI action cap (default 15/UTC day) for regular users.
 * Exempts ADMIN accounts, users with `quotaExempt = true`, and `AUDITOR_EMAIL`.
 * Only counts successful (`status: "OK"`) completions so failed provider calls never burn quota.
 */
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
