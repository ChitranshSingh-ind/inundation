import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/api-auth";
import { callMistralStructured } from "@/lib/mistral";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { GradeReportSchema } from "@/lib/schemas";
import {
  DEFAULT_GRADE_REPORT,
  DEFAULT_PRACTICE_PAPER,
  GradedQuestionResult,
  GradeReport,
  PracticeQuestion,
} from "@/lib/study-types";
import { validateUploadedImages } from "@/lib/upload-validation";

export async function GET() {
  const authResult = await requireApiSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rows = await prisma.gradedAttempt.findMany({
    where: { userId: authResult.userId },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: {
      id: true,
      paperTitle: true,
      score: true,
      total: true,
      feedback: true,
      improvementPlan: true,
      createdAt: true,
    },
  });

  if (rows.length === 0) {
    return NextResponse.json({
      report: DEFAULT_GRADE_REPORT,
      isSample: true,
      history: [],
    });
  }

  const history = rows.map((row) => ({
    id: row.id,
    paperTitle: row.paperTitle,
    earnedScore: row.score,
    totalScore: row.total,
    breakdown: row.feedback as unknown as GradedQuestionResult[],
    improvementPlan: row.improvementPlan as unknown as string[],
    createdAt: row.createdAt.toISOString(),
  }));

  return NextResponse.json({
    report: history[0],
    isSample: false,
    history,
  });
}

export async function POST(request: Request) {
  const authResult = await requireApiSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.userId, "/api/grade", 10, 60_000);
  if (rateLimited) return rateLimited;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart/form-data with answer sheet images." },
      { status: 400 }
    );
  }

  const rawFiles = formData
    .getAll("files")
    .filter((item): item is File => item instanceof File);
  const testId = String(formData.get("testId") ?? "").trim().slice(0, 64);
  const paperTitle = String(formData.get("paperTitle") ?? "").trim().slice(0, 160);

  const validated = await validateUploadedImages(rawFiles);
  if (validated.errorResponse) return validated.errorResponse;

  // Match the exact selected paper (owned by this user) rather than blindly picking latest.
  let selectedPaper: {
    id: string;
    title: string;
    questions: unknown;
  } | null = null;

  if (testId) {
    selectedPaper = await prisma.practiceTest.findFirst({
      where: { id: testId, userId: authResult.userId },
      select: { id: true, title: true, questions: true },
    });
    if (!selectedPaper) {
      return NextResponse.json(
        { error: "Selected practice paper was not found in your account." },
        { status: 404 }
      );
    }
  } else {
    selectedPaper = await prisma.practiceTest.findFirst({
      where: { userId: authResult.userId },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, questions: true },
    });
  }

  const questions =
    (selectedPaper?.questions as unknown as PracticeQuestion[] | undefined) ??
    DEFAULT_PRACTICE_PAPER.questions;
  const resolvedTitle =
    selectedPaper?.title || paperTitle || DEFAULT_PRACTICE_PAPER.title;

  try {
    const rawReport = await callMistralStructured({
      model: "pixtral-12b-2409",
      route: "/api/grade",
      userId: authResult.userId,
      systemPrompt:
        "You are Inundation, a supportive teacher grading handwritten student answers. Return JSON matching GradeReport: `paperTitle`, `earnedScore`, `totalScore`, `breakdown` (array of `number`, `earned`, `maxMarks`, `errorType`: 'CONCEPT GAP' | 'CARELESS SLIP' | 'CORRECT', `feedback`), and `improvementPlan` (array of 2-4 concise action items).",
      userText: `Paper title: ${resolvedTitle}\nQuestions: ${JSON.stringify(questions)}`,
      images: validated.images,
      schema: GradeReportSchema,
    });

    const earnedScore = Math.round(rawReport.earnedScore * 10) / 10;
    const totalScore = Math.round(rawReport.totalScore * 10) / 10;

    const saved = await prisma.gradedAttempt.create({
      data: {
        userId: authResult.userId,
        testId: selectedPaper?.id ?? null,
        paperTitle: resolvedTitle,
        score: earnedScore,
        total: totalScore,
        feedback: rawReport.breakdown,
        improvementPlan: rawReport.improvementPlan,
      },
      select: { id: true, createdAt: true },
    });

    const report: GradeReport & { createdAt: string } = {
      id: saved.id,
      paperTitle: resolvedTitle,
      earnedScore,
      totalScore,
      breakdown: rawReport.breakdown,
      improvementPlan: rawReport.improvementPlan,
      createdAt: saved.createdAt.toISOString(),
    };

    return NextResponse.json({ report, isSample: false });
  } catch (err) {
    const message = err instanceof Error ? err.message : "UNKNOWN";
    if (message === "MISTRAL_API_KEY_MISSING") {
      return NextResponse.json(
        { error: "Mistral API key is not configured on the server." },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: "Could not grade the uploaded answer sheet. Please try again." },
      { status: 502 }
    );
  }
}
