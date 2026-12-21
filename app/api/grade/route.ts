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

  const latest = await prisma.gradedAttempt.findFirst({
    where: { userId: authResult.userId },
    orderBy: { createdAt: "desc" },
  });

  if (!latest) {
    return NextResponse.json({ report: DEFAULT_GRADE_REPORT });
  }

  const report: GradeReport = {
    id: latest.id,
    paperTitle: latest.paperTitle,
    earnedScore: latest.score,
    totalScore: latest.total,
    breakdown: latest.feedback as unknown as GradedQuestionResult[],
    improvementPlan: latest.improvementPlan as unknown as string[],
  };

  return NextResponse.json({ report });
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
  const paperTitle = String(formData.get("paperTitle") ?? "").trim().slice(0, 160);

  const validated = await validateUploadedImages(rawFiles);
  if (validated.errorResponse) return validated.errorResponse;

  const latestPaper = await prisma.practiceTest.findFirst({
    where: { userId: authResult.userId },
    orderBy: { createdAt: "desc" },
  });

  const questions =
    (latestPaper?.questions as unknown as PracticeQuestion[] | undefined) ??
    DEFAULT_PRACTICE_PAPER.questions;
  const resolvedTitle =
    paperTitle || latestPaper?.title || DEFAULT_PRACTICE_PAPER.title;

  try {
    const report = await callMistralStructured({
      model: "pixtral-12b-2409",
      systemPrompt:
        "You are Inundation, a supportive teacher grading handwritten student answers. Return JSON matching GradeReport: `id`, `paperTitle`, `earnedScore`, `totalScore`, `breakdown` (array of `number`, `earned`, `maxMarks`, `errorType`: 'CONCEPT GAP' | 'CARELESS SLIP' | 'CORRECT', `feedback`), and `improvementPlan` (array of 2-4 concise action items).",
      userText: `Paper title: ${resolvedTitle}\nQuestions: ${JSON.stringify(questions)}`,
      images: validated.images,
      schema: GradeReportSchema,
    });

    const saved = await prisma.gradedAttempt.create({
      data: {
        userId: authResult.userId,
        testId: latestPaper?.id ?? null,
        paperTitle: report.paperTitle,
        score: report.earnedScore,
        total: report.totalScore,
        feedback: report.breakdown,
        improvementPlan: report.improvementPlan,
      },
    });

    return NextResponse.json({
      report: {
        ...report,
        id: saved.id,
      },
    });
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
