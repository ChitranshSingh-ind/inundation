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

export interface AdminOverviewData {
  kpis: {
    totalUsers: number;
    adminCount: number;
    suspendedCount: number;
    newUsers7d: number;
    totalScans: number;
    totalTests: number;
    totalGrades: number;
    totalScheduleItems: number;
    avgScorePercent: number | null;
  };
  topSubjects: Array<{ subject: string; count: number }>;
  recentActivity: RecentActivityItem[];
  health: {
    dbConnected: boolean;
    dbLatencyMs: number;
    mistralConfigured: boolean;
    googleOAuthConfigured: boolean;
    authSecretConfigured: boolean;
    nodeEnv: string;
  };
}

/** Shared server-side loader for both SSR `/admin` overview page and `GET /api/admin/overview`. */
export async function getAdminOverviewData(): Promise<AdminOverviewData> {
  const pingStart = Date.now();
  await prisma.$queryRaw`SELECT 1`;
  const dbLatencyMs = Date.now() - pingStart;

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [
    totalUsers,
    adminCount,
    suspendedCount,
    newUsers7d,
    totalScans,
    totalTests,
    totalGrades,
    totalScheduleItems,
    gradeScores,
    scanSubjects,
    testSubjects,
    recentScans,
    recentTests,
    recentGrades,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { role: "ADMIN", suspendedAt: null } }),
    prisma.user.count({ where: { suspendedAt: { not: null } } }),
    prisma.user.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
    prisma.scanAnalysis.count(),
    prisma.practiceTest.count(),
    prisma.gradedAttempt.count(),
    prisma.scheduleItem.count(),
    prisma.gradedAttempt.findMany({
      select: { score: true, total: true },
      take: 500,
      orderBy: { createdAt: "desc" },
    }),
    prisma.scanAnalysis.groupBy({
      by: ["subject"],
      _count: { subject: true },
    }),
    prisma.practiceTest.groupBy({
      by: ["subject"],
      _count: { subject: true },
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

  let avgScorePercent: number | null = null;
  const validGrades = gradeScores.filter((g) => g.total > 0);
  if (validGrades.length > 0) {
    const sumPct = validGrades.reduce(
      (acc, g) => acc + Math.min(100, Math.max(0, (g.score / g.total) * 100)),
      0
    );
    avgScorePercent = Math.round(sumPct / validGrades.length);
  }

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

  return {
    kpis: {
      totalUsers,
      adminCount,
      suspendedCount,
      newUsers7d,
      totalScans,
      totalTests,
      totalGrades,
      totalScheduleItems,
      avgScorePercent,
    },
    topSubjects,
    recentActivity,
    health: {
      dbConnected: true,
      dbLatencyMs,
      mistralConfigured: Boolean(process.env.MISTRAL_API_KEY),
      googleOAuthConfigured: Boolean(
        (process.env.AUTH_GOOGLE_ID ?? process.env.GOOGLE_CLIENT_ID) &&
          (process.env.AUTH_GOOGLE_SECRET ?? process.env.GOOGLE_CLIENT_SECRET)
      ),
      authSecretConfigured: Boolean(process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET),
      nodeEnv: process.env.NODE_ENV ?? "development",
    },
  };
}
