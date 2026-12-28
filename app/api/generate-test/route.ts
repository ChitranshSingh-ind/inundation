import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { reserveDailyQuota } from "@/lib/daily-quota";
import {
  formatMemoryForPrompt,
  getOrCreateStudentProfile,
} from "@/lib/student-memory";
import { requireApiSession } from "@/lib/api-auth";
import {
  callMistralStructured,
  getMistralHttpError,
  MISTRAL_TEXT_MODEL,
} from "@/lib/mistral";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  GenerateTestRequestSchema,
  MistralPracticePaperOutputSchema,
} from "@/lib/schemas";
import {
  DEFAULT_PRACTICE_PAPER,
  normalizeDifficulty,
  parseStoredScanPayload,
  PracticePaper,
  StoredPracticeQuestion,
  stripAnswerKeys,
} from "@/lib/study-types";

export async function GET() {
  const authResult = await requireApiSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.userId, "/api/generate-test:get", 60, 60_000);
  if (rateLimited) return rateLimited;

  const rows = await prisma.practiceTest.findMany({
    where: { userId: authResult.userId },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: {
      id: true,
      title: true,
      subject: true,
      difficulty: true,
      totalMarks: true,
      questions: true,
      createdAt: true,
    },
  });

  if (rows.length === 0) {
    return NextResponse.json({
      paper: DEFAULT_PRACTICE_PAPER,
      isSample: true,
      history: [],
    });
  }

  const history: PracticePaper[] = rows.map((row) => {
    const storedQuestions = Array.isArray(row.questions)
      ? (row.questions as unknown as StoredPracticeQuestion[])
      : [];
    return {
      id: row.id,
      title: row.title,
      subject: row.subject,
      difficulty: normalizeDifficulty(row.difficulty),
      totalMarks: row.totalMarks,
      createdAt: row.createdAt.toISOString(),
      questions: stripAnswerKeys(storedQuestions),
    };
  });

  return NextResponse.json({
    paper: history[0],
    isSample: false,
    history,
  });
}

export async function POST(request: Request) {
  const authResult = await requireApiSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(
    authResult.userId,
    "/api/generate-test",
    10,
    60_000
  );
  if (rateLimited) return rateLimited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = GenerateTestRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid test parameters.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const normalizedDifficulty = normalizeDifficulty(parsed.data.difficulty);

  let selectedScan: { id: string; subject: string; topics: unknown } | null = null;
  if (parsed.data.scanId) {
    selectedScan = await prisma.scanAnalysis.findFirst({
      where: { id: parsed.data.scanId, userId: authResult.userId },
      select: { id: true, subject: true, topics: true },
    });
    if (!selectedScan) {
      return NextResponse.json(
        { error: "Selected scan analysis was not found in your account." },
        { status: 404 }
      );
    }
  } else if (!parsed.data.customTopics) {
    selectedScan = await prisma.scanAnalysis.findFirst({
      where: { userId: authResult.userId },
      orderBy: { createdAt: "desc" },
      select: { id: true, subject: true, topics: true },
    });
  }

  const scanPayload = selectedScan
    ? parseStoredScanPayload(selectedScan.topics, selectedScan.subject)
    : null;

  const scanTopicsSummary =
    scanPayload && scanPayload.topics.length > 0
      ? scanPayload.topics
          .map(
            (t) =>
              `${t.subject}: ${t.topic} (${t.priority}; mistakes: ${t.spottedMistakes})`
          )
          .join("; ")
      : "";

  const weakTopicsSummary = [
    parsed.data.customTopics ? `Custom topics requested: ${parsed.data.customTopics}` : "",
    scanTopicsSummary ? `Scanned weak topics: ${scanTopicsSummary}` : "",
  ]
    .filter(Boolean)
    .join("\n") || "General curriculum fundamentals";

  const quota = await reserveDailyQuota(authResult.userId, "/api/generate-test");
  if (!quota.allowed) return quota.errorResponse;

  const profileMemory = await getOrCreateStudentProfile(authResult.userId)
    .then(formatMemoryForPrompt)
    .catch(() => "");

  try {
    const rawPaper = await callMistralStructured({
      model: MISTRAL_TEXT_MODEL,
      route: "/api/generate-test",
      userId: authResult.userId,
      systemPrompt: [
        "You are Inundation, an expert school practice paper author.",
        "When student memory and learned test-maker habits are provided, emulate the test-maker's style, question framing, mark patterns, and common traps while focusing heavily on the student's recurring weak topics.",
        "Return ONLY valid JSON with:",
        "- `title`: concise paper title",
        "- `subject`: subject string",
        "- `difficulty`: 'easy' | 'medium' | 'hard'",
        "- `questions`: array of EXACTLY the requested count mixing 'MCQ', 'SHORT', and 'LONG' question types.",
        "Each question must include:",
        "- `id`: string",
        "- `number`: '01', '02', ...",
        "- `type`: 'MCQ' | 'SHORT' | 'LONG'",
        "- `marks`: positive integer (MCQ 2-4, SHORT 4-6, LONG 6-10)",
        "- `topicTag`: short uppercase topic label",
        "- `prompt`: clear exam question",
        "- `options`: array of 4 choices (e.g., 'A. ...', 'B. ...', 'C. ...', 'D. ...') REQUIRED for every MCQ",
        "- `expectedAnswer`: accurate canonical answer (double-check every sign and arithmetic step; for factored quadratics, expand back to verify it matches the prompt)",
        "- `rubric`: concise marking rubric describing how to award partial/full marks",
        "Write math cleanly using plain/Unicode notation (e.g., x² + x - 6 = 0, √3, ±, Δ = b² - 4ac). Never wrap formulas in $...$ or $$...$$ LaTeX delimiters.",
      ].join("\n"),
      userText: [
        `Subject: ${parsed.data.subject}`,
        `Difficulty: ${normalizedDifficulty}`,
        `Question count: ${parsed.data.questionCount}`,
        weakTopicsSummary,
        profileMemory ? `\nLongitudinal Student Profile & Test-Maker Memory:\n${profileMemory}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
      schema: MistralPracticePaperOutputSchema,
    });

    // Normalize server-side so React keys, numbering, and totalMarks are always accurate.
    const storedQuestions: StoredPracticeQuestion[] = rawPaper.questions
      .slice(0, parsed.data.questionCount)
      .map((q, idx) => ({
        id: `q-${Date.now()}-${idx + 1}`,
        number: String(idx + 1).padStart(2, "0"),
        type: q.type,
        marks: q.marks,
        topicTag: q.topicTag,
        prompt: q.prompt,
        ...(q.type === "MCQ" && q.options ? { options: q.options } : {}),
        expectedAnswer: q.expectedAnswer ?? "",
        rubric: q.rubric ?? `Award up to ${q.marks} marks for a clear, accurate response.`,
      }));
    const computedTotalMarks = storedQuestions.reduce((sum, q) => sum + q.marks, 0);

    const saved = await prisma.practiceTest.create({
      data: {
        userId: authResult.userId,
        title: rawPaper.title,
        subject: parsed.data.subject,
        difficulty: normalizedDifficulty,
        totalMarks: computedTotalMarks,
        questions: storedQuestions as unknown as Prisma.InputJsonValue,
      },
      select: { id: true, createdAt: true },
    });

    // Strip answer keys & rubrics before returning to the student client.
    const paper: PracticePaper = {
      id: saved.id,
      title: rawPaper.title,
      subject: parsed.data.subject,
      difficulty: normalizedDifficulty,
      totalMarks: computedTotalMarks,
      createdAt: saved.createdAt.toISOString(),
      questions: stripAnswerKeys(storedQuestions),
    };

    return NextResponse.json({ paper, isSample: false });
  } catch (err) {
    const { status, error } = getMistralHttpError(
      err,
      "Could not generate practice paper. Please try again."
    );
    return NextResponse.json({ error }, { status });
  } finally {
    await quota.release();
  }
}
