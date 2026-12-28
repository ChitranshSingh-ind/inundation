import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getDailyQuotaStatus } from "@/lib/daily-quota";
import { requireApiSession } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { getOrCreateStudentProfile } from "@/lib/student-memory";

interface RawTopic {
  subject?: string;
  topic?: string;
  priority?: string;
  whyReviseFirst?: string;
}

function extractTopics(raw: unknown): RawTopic[] {
  if (Array.isArray(raw)) {
    return raw as RawTopic[];
  }
  if (raw && typeof raw === "object" && "topics" in raw) {
    const nested = (raw as { topics?: unknown }).topics;
    if (Array.isArray(nested)) {
      return nested as RawTopic[];
    }
  }
  return [];
}

export async function GET() {
  const authResult = await requireApiSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.userId, "/api/progress", 60, 60_000);
  if (rateLimited) return rateLimited;

  const [
    totalScans,
    totalTests,
    totalGrades,
    avgScoreRows,
    scans,
    tests,
    grades,
    scheduleCount,
    openTicketCount,
    quota,
    studentProfile,
  ] = await Promise.all([
    prisma.scanAnalysis.count({ where: { userId: authResult.userId } }),
    prisma.practiceTest.count({ where: { userId: authResult.userId } }),
    prisma.gradedAttempt.count({ where: { userId: authResult.userId } }),
    prisma.$queryRaw<Array<{ avg_pct: number | null }>>`
      SELECT AVG(LEAST(100, GREATEST(0, (score / NULLIF(total, 0)) * 100)))::float AS avg_pct
      FROM "GradedAttempt"
      WHERE "userId" = ${authResult.userId} AND total > 0
    `,
    prisma.scanAnalysis.findMany({
      where: { userId: authResult.userId },
      orderBy: { createdAt: "desc" },
      take: 25,
      select: { id: true, subject: true, topics: true, createdAt: true },
    }),
    prisma.practiceTest.findMany({
      where: { userId: authResult.userId },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { id: true, subject: true, difficulty: true, totalMarks: true, createdAt: true },
    }),
    prisma.gradedAttempt.findMany({
      where: { userId: authResult.userId },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: { id: true, paperTitle: true, score: true, total: true, createdAt: true },
    }),
    prisma.scheduleItem.count({ where: { userId: authResult.userId } }),
    prisma.bugTicket
      .count({
        where: {
          userId: authResult.userId,
          status: { in: ["OPEN", "IN_PROGRESS"] },
        },
      })
      .catch((err) => {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2021") {
          return 0;
        }
        throw err;
      }),
    getDailyQuotaStatus(authResult.userId).catch(() => null),
    getOrCreateStudentProfile(authResult.userId).catch(() => null),
  ]);

  const rawAvg = avgScoreRows[0]?.avg_pct;
  const avgScorePercent =
    typeof rawAvg === "number" && Number.isFinite(rawAvg) ? Math.round(rawAvg) : null;

  const subjectCounts = new Map<string, number>();
  for (const s of scans) {
    subjectCounts.set(s.subject, (subjectCounts.get(s.subject) ?? 0) + 1);
  }
  for (const t of tests) {
    subjectCounts.set(t.subject, (subjectCounts.get(t.subject) ?? 0) + 1);
  }
  const subjects = [...subjectCounts.entries()]
    .map(([subject, count]) => ({ subject, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const allWeakTopics: Array<{
    scanId: string;
    subject: string;
    topic: string;
    priority: string;
    reason: string;
  }> = [];
  for (const scan of scans.slice(0, 5)) {
    const topics = extractTopics(scan.topics);
    for (const t of topics) {
      if (t.priority === "HIGH" || t.priority === "MED") {
        allWeakTopics.push({
          scanId: scan.id,
          subject: t.subject ?? scan.subject,
          topic: t.topic ?? "Review topic",
          priority: t.priority,
          reason: t.whyReviseFirst ?? "",
        });
      }
    }
  }
  const weakTopics = allWeakTopics.slice(0, 8);

  const scoreTrend = grades
    .filter((g) => g.total > 0)
    .slice(0, 10)
    .reverse()
    .map((g) => ({
      id: g.id,
      title: g.paperTitle,
      score: g.score,
      total: g.total,
      percent: Math.round(Math.min(100, Math.max(0, (g.score / g.total) * 100))),
      createdAt: g.createdAt.toISOString(),
    }));

  return NextResponse.json({
    summary: {
      totalScans,
      totalTests,
      totalGrades,
      avgScorePercent,
      scheduleBlocks: scheduleCount,
      openTickets: openTicketCount,
      highPriorityTopics: allWeakTopics.filter((t) => t.priority === "HIGH").length,
    },
    subjects,
    weakTopics,
    scoreTrend,
    quota,
    studentProfile,
    recentRecords: {
      scans: scans.slice(0, 10).map((s) => ({
        id: s.id,
        title: s.subject,
        createdAt: s.createdAt.toISOString(),
      })),
      tests: tests.slice(0, 10).map((t) => ({
        id: t.id,
        title: `${t.subject} (${t.difficulty}) · ${t.totalMarks}m`,
        createdAt: t.createdAt.toISOString(),
      })),
      grades: grades.slice(0, 10).map((g) => ({
        id: g.id,
        title: `${g.paperTitle} — ${g.score}/${g.total}`,
        createdAt: g.createdAt.toISOString(),
      })),
    },
  });
}
