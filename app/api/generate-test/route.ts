import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/api-auth";
import { callMistralStructured } from "@/lib/mistral";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  GenerateTestRequestSchema,
  PracticePaperSchema,
} from "@/lib/schemas";
import {
  DEFAULT_PRACTICE_PAPER,
  PracticePaper,
  PracticeQuestion,
  ScannedTopic,
} from "@/lib/study-types";

export async function GET() {
  const authResult = await requireApiSession();
  if (authResult.errorResponse) return authResult.errorResponse;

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

  const history: PracticePaper[] = rows.map((row) => ({
    id: row.id,
    title: row.title,
    subject: row.subject,
    difficulty: row.difficulty as PracticePaper["difficulty"],
    totalMarks: row.totalMarks,
    createdAt: row.createdAt.toISOString(),
    questions: row.questions as unknown as PracticeQuestion[],
  }));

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

  const latestScan = await prisma.scanAnalysis.findFirst({
    where: { userId: authResult.userId },
    orderBy: { createdAt: "desc" },
    select: { topics: true },
  });

  const scanTopics = (latestScan?.topics as unknown as ScannedTopic[] | undefined) ?? [];
  const weakTopicsSummary =
    scanTopics.length > 0
      ? scanTopics
          .map((t) => `${t.subject}: ${t.topic} (${t.priority})`)
          .join("; ")
      : "General curriculum fundamentals";

  try {
    const rawPaper = await callMistralStructured({
      model: "mistral-small-latest",
      route: "/api/generate-test",
      userId: authResult.userId,
      systemPrompt:
        "You are Inundation, a school practice paper author. Return JSON matching PracticePaper: `title`, `subject`, `difficulty` ('Foundational' | 'Standard' | 'Challenge'), `questions` (array of EXACTLY the requested count, each with `id`, `number` '01'.., `type` 'MCQ' | 'SHORT', `marks` integer, `topicTag`, `prompt`, and `options` array of 4 choices for every MCQ).",
      userText: `Subject: ${parsed.data.subject}\nDifficulty: ${parsed.data.difficulty}\nQuestion count: ${parsed.data.questionCount}\nStudent weak topics: ${weakTopicsSummary}`,
      schema: PracticePaperSchema,
    });

    // Normalize server-side so React keys and totalMarks are always accurate.
    const questions: PracticeQuestion[] = rawPaper.questions
      .slice(0, parsed.data.questionCount)
      .map((q, idx) => ({
        ...q,
        id: `q-${Date.now()}-${idx + 1}`,
        number: String(idx + 1).padStart(2, "0"),
      }));
    const computedTotalMarks = questions.reduce((sum, q) => sum + q.marks, 0);

    const saved = await prisma.practiceTest.create({
      data: {
        userId: authResult.userId,
        title: rawPaper.title,
        subject: parsed.data.subject,
        difficulty: parsed.data.difficulty,
        totalMarks: computedTotalMarks,
        questions,
      },
      select: { id: true, createdAt: true },
    });

    const paper: PracticePaper = {
      id: saved.id,
      title: rawPaper.title,
      subject: parsed.data.subject,
      difficulty: parsed.data.difficulty,
      totalMarks: computedTotalMarks,
      createdAt: saved.createdAt.toISOString(),
      questions,
    };

    return NextResponse.json({ paper, isSample: false });
  } catch (err) {
    const message = err instanceof Error ? err.message : "UNKNOWN";
    if (message === "MISTRAL_API_KEY_MISSING") {
      return NextResponse.json(
        { error: "Mistral API key is not configured on the server." },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: "Could not generate practice paper. Please try again." },
      { status: 502 }
    );
  }
}
