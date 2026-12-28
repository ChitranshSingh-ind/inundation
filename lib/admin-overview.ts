import { getMistralKeyStatus } from "@/lib/mistral";
import { prisma } from "@/lib/prisma";

export interface RecentActivityItem {
  id: string;
  type: "SCAN" | "TEST" | "GRADE";
  title: string;
  subject: string;
  userId: string;
  userEmail: string;
  userName: string | null;
  meta: string;
  createdAt: string;
}

export interface DailyActivityPoint {
  date: string;
  label: string;
  signups: number;
  aiEvents: number;
}

export interface AdminOverviewData {
  kpis: {
    totalUsers: number;
    activeUsers7d: number;
    adminCount: number;
    suspendedCount: number;
    newUsers7d: number;
    totalScans: number;
    totalTests: number;
    totalGrades: number;
    totalScheduleItems: number;
    avgScorePercent: number | null;
    aiCalls24h: number;
    aiErrors24h: number;
    openTickets: number;
  };
  dailyActivity: DailyActivityPoint[];
  topSubjects: Array<{ subject: string; count: number }>;
  recentActivity: RecentActivityItem[];
  health: {
    dbConnected: boolean;
    dbLatencyMs: number;
    mistralConfigured: boolean;
    mistralKeySource: string;
    googleOAuthConfigured: boolean;
    authSecretConfigured: boolean;
    nodeEnv: string;
  };
}

function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Shared server-side loader for both SSR `/admin` overview page and `GET /api/admin/overview`. */
export async function getAdminOverviewData(): Promise<AdminOverviewData> {
  const pingStart = Date.now();
  await prisma.$queryRaw`SELECT 1`;
  const dbLatencyMs = Date.now() - pingStart;

  const now = Date.now();
  const sevenDaysAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
  const oneDayAgo = new Date(now - 24 * 60 * 60 * 1000);
  const mistralStatus = getMistralKeyStatus();

  const [
    totalUsers,
    activeUsers7d,
    adminCount,
    suspendedCount,
    newUsers7d,
    totalScans,
    totalTests,
    totalGrades,
    totalScheduleItems,
    aiCalls24h,
    aiErrors24h,
    avgScoreRows,
    scanSubjects,
    testSubjects,
    recentUserDates,
    recentAiDates,
    recentScans,
    recentTests,
    recentGrades,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { lastSignInAt: { gte: sevenDaysAgo } } }),
    prisma.user.count({ where: { role: "ADMIN", suspendedAt: null } }),
    prisma.user.count({ where: { suspendedAt: { not: null } } }),
    prisma.user.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
    prisma.scanAnalysis.count(),
    prisma.practiceTest.count(),
    prisma.gradedAttempt.count(),
    prisma.scheduleItem.count(),
    prisma.aiUsageLog.count({
      where: { createdAt: { gte: oneDayAgo }, status: { in: ["OK", "ERROR"] } },
    }),
    prisma.aiUsageLog.count({
      where: { createdAt: { gte: oneDayAgo }, status: "ERROR" },
    }),
    prisma.$queryRaw<Array<{ avg_pct: number | null }>>`
      SELECT AVG(LEAST(100, GREATEST(0, (score / NULLIF(total, 0)) * 100)))::float AS avg_pct
      FROM "GradedAttempt"
      WHERE total > 0
    `,
    prisma.scanAnalysis.groupBy({
      by: ["subject"],
      _count: { subject: true },
      orderBy: { _count: { subject: "desc" } },
      take: 10,
    }),
    prisma.practiceTest.groupBy({
      by: ["subject"],
      _count: { subject: true },
      orderBy: { _count: { subject: "desc" } },
      take: 10,
    }),
    prisma.user.findMany({
      where: { createdAt: { gte: sevenDaysAgo } },
      select: { createdAt: true },
    }),
    prisma.aiUsageLog.findMany({
      where: { createdAt: { gte: sevenDaysAgo }, status: { in: ["OK", "ERROR"] } },
      select: { createdAt: true },
    }),
    prisma.scanAnalysis.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        subject: true,
        createdAt: true,
        user: { select: { id: true, email: true, name: true } },
      },
    }),
    prisma.practiceTest.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        subject: true,
        difficulty: true,
        totalMarks: true,
        createdAt: true,
        user: { select: { id: true, email: true, name: true } },
      },
    }),
    prisma.gradedAttempt.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        paperTitle: true,
        score: true,
        total: true,
        createdAt: true,
        user: { select: { id: true, email: true, name: true } },
      },
    }),
  ]);

  const rawAvg = avgScoreRows[0]?.avg_pct;
  const avgScorePercent =
    typeof rawAvg === "number" && Number.isFinite(rawAvg) ? Math.round(rawAvg) : null;

  const subjectCounts = new Map<string, number>();
  for (const row of scanSubjects) {
    subjectCounts.set(row.subject, (subjectCounts.get(row.subject) ?? 0) + row._count.subject);
  }
  for (const row of testSubjects) {
    subjectCounts.set(row.subject, (subjectCounts.get(row.subject) ?? 0) + row._count.subject);
  }
  const topSubjects = [...subjectCounts.entries()]
    .map(([subject, count]) => ({ subject, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  // Build 7-day rolling timeline
  const signupByDay = new Map<string, number>();
  const aiByDay = new Map<string, number>();
  for (const u of recentUserDates) {
    const k = dayKey(u.createdAt);
    signupByDay.set(k, (signupByDay.get(k) ?? 0) + 1);
  }
  for (const a of recentAiDates) {
    const k = dayKey(a.createdAt);
    aiByDay.set(k, (aiByDay.get(k) ?? 0) + 1);
  }

  const dailyActivity: DailyActivityPoint[] = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now - i * 24 * 60 * 60 * 1000);
    const key = dayKey(d);
    dailyActivity.push({
      date: key,
      label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      signups: signupByDay.get(key) ?? 0,
      aiEvents: aiByDay.get(key) ?? 0,
    });
  }

  const recentActivity: RecentActivityItem[] = [
    ...recentScans.map((s) => ({
      id: s.id,
      type: "SCAN" as const,
      title: `Paper scan — ${s.subject}`,
      subject: s.subject,
      userId: s.user.id,
      userEmail: s.user.email,
      userName: s.user.name,
      meta: "Analysis",
      createdAt: s.createdAt.toISOString(),
    })),
    ...recentTests.map((t) => ({
      id: t.id,
      type: "TEST" as const,
      title: t.title,
      subject: t.subject,
      userId: t.user.id,
      userEmail: t.user.email,
      userName: t.user.name,
      meta: `${t.difficulty} · ${t.totalMarks}m`,
      createdAt: t.createdAt.toISOString(),
    })),
    ...recentGrades.map((g) => ({
      id: g.id,
      type: "GRADE" as const,
      title: g.paperTitle,
      subject: "Graded",
      userId: g.user.id,
      userEmail: g.user.email,
      userName: g.user.name,
      meta: `${g.score}/${g.total}`,
      createdAt: g.createdAt.toISOString(),
    })),
  ]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 10);

  const openTickets = await prisma.bugTicket
    .count({ where: { status: { in: ["OPEN", "IN_PROGRESS"] } } })
    .catch(() => 0);

  return {
    kpis: {
      totalUsers,
      activeUsers7d,
      adminCount,
      suspendedCount,
      newUsers7d,
      totalScans,
      totalTests,
      totalGrades,
      totalScheduleItems,
      avgScorePercent,
      aiCalls24h,
      aiErrors24h,
      openTickets,
    },
    dailyActivity,
    topSubjects,
    recentActivity,
    health: {
      dbConnected: true,
      dbLatencyMs,
      mistralConfigured: mistralStatus.configured,
      mistralKeySource: mistralStatus.source,
      googleOAuthConfigured: Boolean(
        (process.env.AUTH_GOOGLE_ID ?? process.env.GOOGLE_CLIENT_ID) &&
          (process.env.AUTH_GOOGLE_SECRET ?? process.env.GOOGLE_CLIENT_SECRET)
      ),
      authSecretConfigured: Boolean(process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET),
      nodeEnv: process.env.NODE_ENV ?? "development",
    },
  };
}
