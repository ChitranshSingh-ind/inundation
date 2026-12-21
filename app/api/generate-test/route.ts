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

  const latest = await prisma.practiceTest.findFirst({
    where: { userId: authResult.userId },
    orderBy: { createdAt: "desc" },
  });

  if (!latest) {
    return NextResponse.json({ paper: DEFAULT_PRACTICE_PAPER });
  }

  const paper: PracticePaper = {
    id: latest.id,
    title: latest.title,
    subject: latest.subject,
    difficulty: latest.difficulty as PracticePaper["difficulty"],
    totalMarks: latest.totalMarks,
    createdAt: latest.createdAt.toISOString(),
    questions: latest.questions as unknown as PracticeQuestion[],
  };

  return NextResponse.json({ paper });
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
  });

  const scanTopics = (latestScan?.topics as ScannedTopic[] | undefined) ?? [];
  const weakTopicsSummary =
    scanTopics.length > 0
      ? scanTopics
          .map((t) => `${t.subject}: ${t.topic} (${t.priority})`)
          .join("; ")
      : "General curriculum fundamentals";

  try {
    const paper = await callMistralStructured({
      model: "mistral-small-latest",
      systemPrompt:
        "You are Inundation, a school practice paper author. Return JSON matching PracticePaper: `id`, `title`, `subject`, `difficulty` ('Foundational' | 'Standard' | 'Challenge'), `totalMarks` (sum of question marks), `createdAt`, and `questions` (array of `id`, `number` '01'.., `type` 'MCQ' | 'SHORT', `marks`, `topicTag`, `prompt`, and `options` for MCQ).",
      userText: `Subject: ${parsed.data.subject}\nDifficulty: ${parsed.data.difficulty}\nQuestion count: ${parsed.data.questionCount}\nStudent weak topics: ${weakTopicsSummary}`,
      schema: PracticePaperSchema,
    });

    const saved = await prisma.practiceTest.create({
      data: {
        userId: authResult.userId,
        title: paper.title,
        subject: paper.subject,
        difficulty: paper.difficulty,
        totalMarks: paper.totalMarks,
        questions: paper.questions,
      },
    });

    return NextResponse.json({
      paper: {
        ...paper,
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
      { error: "Could not generate practice paper. Please try again." },
      { status: 502 }
    );
  }
}
