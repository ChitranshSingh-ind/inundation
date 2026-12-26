import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { requireApiSession } from "@/lib/api-auth";
import {
  callMistralStructured,
  MISTRAL_TEXT_MODEL,
  MISTRAL_VISION_MODEL,
} from "@/lib/mistral";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { GradeJsonRequestSchema, GradeReportSchema } from "@/lib/schemas";
import {
  DEFAULT_GRADE_REPORT,
  DEFAULT_PRACTICE_PAPER,
  GradedQuestionResult,
  GradeReport,
  StoredPracticeQuestion,
} from "@/lib/study-types";
import { ValidatedImage, validateUploadedImages } from "@/lib/upload-validation";

export async function GET() {
  const authResult = await requireApiSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rows = await prisma.gradedAttempt.findMany({
    where: { userId: authResult.userId },
    orderBy: { createdAt: "desc" },
    take: 20,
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
  });

  if (rows.length === 0) {
    return NextResponse.json({
      report: DEFAULT_GRADE_REPORT,
      isSample: true,
      history: [],
    });
  }

  const history: GradeReport[] = rows.map((row) => ({
    id: row.id,
    testId: row.testId,
    paperTitle: row.paperTitle,
    earnedScore: row.score,
    totalScore: row.total,
    breakdown: Array.isArray(row.feedback)
      ? (row.feedback as unknown as GradedQuestionResult[])
      : [],
    improvementPlan: Array.isArray(row.improvementPlan)
      ? (row.improvementPlan as unknown as string[])
      : [],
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

  const contentType = request.headers.get("content-type") ?? "";
  let testId = "";
  let paperTitle = "";
  let typedAnswers: Record<string, string> = {};
  let validatedImages: ValidatedImage[] = [];

  if (contentType.includes("application/json")) {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }
    const parsed = GradeJsonRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid grading payload.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    testId = parsed.data.testId ?? "";
    paperTitle = parsed.data.paperTitle ?? "";
    typedAnswers = parsed.data.answers ?? {};
  } else {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json(
        { error: "Expected multipart/form-data or JSON grading payload." },
        { status: 400 }
      );
    }

    testId = String(formData.get("testId") ?? "").trim().slice(0, 64);
    paperTitle = String(formData.get("paperTitle") ?? "").trim().slice(0, 180);

    const rawAnswersField = formData.get("answers");
    if (typeof rawAnswersField === "string" && rawAnswersField.trim()) {
      try {
        const parsedJson = JSON.parse(rawAnswersField) as unknown;
        const validatedMap = GradeJsonRequestSchema.shape.answers.safeParse(parsedJson);
        if (!validatedMap.success) {
          return NextResponse.json(
            { error: "Invalid typed answers format." },
            { status: 400 }
          );
        }
        typedAnswers = validatedMap.data ?? {};
      } catch {
        return NextResponse.json(
          { error: "Typed answers must be valid JSON." },
          { status: 400 }
        );
      }
    }

    const rawFiles = formData
      .getAll("files")
      .filter((item): item is File => item instanceof File && item.size > 0);

    if (rawFiles.length > 0) {
      const validated = await validateUploadedImages(rawFiles);
      if (validated.errorResponse) return validated.errorResponse;
      validatedImages = validated.images;
    }
  }

  const hasTypedAnswers = Object.values(typedAnswers).some((v) => v.trim().length > 0);
  if (validatedImages.length === 0 && !hasTypedAnswers) {
    return NextResponse.json(
      { error: "Submit typed answers or upload at least one photo of your handwritten sheet." },
      { status: 400 }
    );
  }

  // Strictly match selected paper owned by this user.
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

  const questions: StoredPracticeQuestion[] =
    selectedPaper && Array.isArray(selectedPaper.questions)
      ? (selectedPaper.questions as unknown as StoredPracticeQuestion[])
      : DEFAULT_PRACTICE_PAPER.questions;
  const resolvedTitle =
    selectedPaper?.title || paperTitle || DEFAULT_PRACTICE_PAPER.title;

  const model =
    validatedImages.length > 0 ? MISTRAL_VISION_MODEL : MISTRAL_TEXT_MODEL;

  try {
    const rawReport = await callMistralStructured({
      model,
      route: "/api/grade",
      userId: authResult.userId,
      systemPrompt: [
        "You are Inundation, a supportive, fair school teacher grading a student's answers against the paper rubric.",
        "Evaluate every question using the provided `expectedAnswer` and `rubric` when available.",
        "Return ONLY valid JSON matching:",
        "- `paperTitle`: string",
        "- `earnedScore`: total marks earned (sum of breakdown.earned)",
        "- `totalScore`: total possible marks (sum of breakdown.maxMarks)",
        "- `breakdown`: array with one entry per question containing:",
        "  - `number`: question number ('01', '02', ...)",
        "  - `prompt`: short question prompt",
        "  - `studentAnswer`: what the student wrote or selected (or 'No answer provided')",
        "  - `correctAnswer`: concise expected/correct answer",
        "  - `earned`: numeric score earned (0 to maxMarks)",
        "  - `maxMarks`: numeric max marks for this question",
        "  - `errorType`: 'CONCEPT GAP' | 'CARELESS SLIP' | 'CORRECT'",
        "  - `feedback`: clear, constructive explanation",
        "- `improvementPlan`: array of 2-5 prioritized, actionable next steps to improve.",
      ].join("\n"),
      userText: [
        `Paper title: ${resolvedTitle}`,
        `Questions & server-side rubrics: ${JSON.stringify(questions)}`,
        hasTypedAnswers
          ? `Student typed answers (keyed by question number): ${JSON.stringify(typedAnswers)}`
          : "No typed answers provided; read the student's work from the uploaded handwritten image(s).",
      ].join("\n\n"),
      images: validatedImages,
      schema: GradeReportSchema,
    });

    // Normalize scores deterministically from breakdown.
    const normalizedBreakdown: GradedQuestionResult[] = rawReport.breakdown.map(
      (row, idx) => {
        const matchedQ = questions.find((q) => q.number === row.number) ?? questions[idx];
        const maxMarks = matchedQ?.marks ?? row.maxMarks;
        const clampedEarned = Math.max(0, Math.min(maxMarks, Math.round(row.earned * 10) / 10));
        return {
          number: row.number,
          prompt: row.prompt || matchedQ?.prompt,
          studentAnswer:
            row.studentAnswer ||
            (matchedQ ? typedAnswers[matchedQ.number] : undefined) ||
            (validatedImages.length > 0 ? "From uploaded sheet" : "No answer provided"),
          correctAnswer: row.correctAnswer || matchedQ?.expectedAnswer || "",
          earned: clampedEarned,
          maxMarks,
          errorType: row.errorType,
          feedback: row.feedback,
        };
      }
    );

    const earnedScore =
      Math.round(normalizedBreakdown.reduce((sum, r) => sum + r.earned, 0) * 10) / 10;
    const totalScore =
      Math.round(normalizedBreakdown.reduce((sum, r) => sum + r.maxMarks, 0) * 10) / 10 ||
      Math.round(rawReport.totalScore * 10) / 10;

    const saved = await prisma.gradedAttempt.create({
      data: {
        userId: authResult.userId,
        testId: selectedPaper?.id ?? null,
        paperTitle: resolvedTitle,
        score: earnedScore,
        total: totalScore,
        feedback: normalizedBreakdown as unknown as Prisma.InputJsonValue,
        improvementPlan: rawReport.improvementPlan as unknown as Prisma.InputJsonValue,
      },
      select: { id: true, createdAt: true },
    });

    const report: GradeReport = {
      id: saved.id,
      testId: selectedPaper?.id ?? null,
      paperTitle: resolvedTitle,
      earnedScore,
      totalScore,
      breakdown: normalizedBreakdown,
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
      { error: "Could not grade the submitted answers. Please try again." },
      { status: 502 }
    );
  }
}
