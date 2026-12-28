import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireApiSession } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { getOrCreateStudentProfile } from "@/lib/student-memory";
import { stripAnswerKeys, type StoredPracticeQuestion } from "@/lib/study-types";

export async function GET() {
  const authResult = await requireApiSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.userId, "/api/account/export", 6, 10 * 60_000);
  if (rateLimited) return rateLimited;

  const [user, studentProfile, scans, tests, grades, predictions, schedule, tickets] = await Promise.all([
    prisma.user.findUnique({
      where: { id: authResult.userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        emailVerified: true,
        lastSignInAt: true,
        createdAt: true,
        accounts: { select: { provider: true, createdAt: true } },
      },
    }),
    getOrCreateStudentProfile(authResult.userId).catch(() => null),
    prisma.scanAnalysis.findMany({
      where: { userId: authResult.userId },
      orderBy: { createdAt: "desc" },
      select: { id: true, subject: true, topics: true, createdAt: true },
    }),
    prisma.practiceTest.findMany({
      where: { userId: authResult.userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        subject: true,
        difficulty: true,
        totalMarks: true,
        questions: true,
        createdAt: true,
      },
    }),
    prisma.gradedAttempt.findMany({
      where: { userId: authResult.userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        testId: true,
        paperTitle: true,
        score: true,
        total: true,
        feedback: true,
        improvementPlan: true,
        createdAt: true,
      },
    }),
    prisma.testPrediction.findMany({
      where: { userId: authResult.userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        subject: true,
        examTitle: true,
        confidence: true,
        readinessScore: true,
        payload: true,
        createdAt: true,
      },
    }),
    prisma.scheduleItem.findMany({
      where: { userId: authResult.userId },
      orderBy: { startTime: "asc" },
      select: {
        id: true,
        title: true,
        detail: true,
        category: true,
        dayOfWeek: true,
        startTime: true,
        endTime: true,
        priority: true,
        createdAt: true,
      },
    }),
    prisma.bugTicket
      .findMany({
        where: { userId: authResult.userId },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          category: true,
          severity: true,
          pageUrl: true,
          description: true,
          status: true,
          adminNote: true,
          createdAt: true,
        },
      })
      .catch((err) => {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2021") {
          return [];
        }
        throw err;
      }),
  ]);

  if (!user) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  const sanitizedTests = tests.map((t) => ({
    ...t,
    questions: Array.isArray(t.questions)
      ? stripAnswerKeys(t.questions as unknown as StoredPracticeQuestion[])
      : [],
  }));

  const exportPayload = {
    exportedAt: new Date().toISOString(),
    app: "Inundation",
    account: user,
    studentProfile,
    scanAnalyses: scans,
    practiceTests: sanitizedTests,
    gradedAttempts: grades,
    testPredictions: predictions,
    scheduleItems: schedule,
    bugTickets: tickets,
  };

  return new NextResponse(JSON.stringify(exportPayload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="inundation-study-data-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
