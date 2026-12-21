import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth";
import { getUserStudyData, updateUserStudyData } from "@/lib/db";
import { callMistralStructured } from "@/lib/mistral";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  GenerateTestRequestSchema,
  PracticePaperSchema,
} from "@/lib/schemas";

export async function GET() {
  const auth = await requireApiSession();
  if (auth.errorResponse) return auth.errorResponse;

  const data = await getUserStudyData(auth.session.userId);
  return NextResponse.json({ paper: data.activePaper });
}

export async function POST(request: Request) {
  const auth = await requireApiSession();
  if (auth.errorResponse) return auth.errorResponse;

  const rateLimited = checkRateLimit(
    auth.session.userId,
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

  const userData = await getUserStudyData(auth.session.userId);
  const weakTopicsSummary = userData.scanTopics
    .map((t) => `${t.subject}: ${t.topic} (${t.priority})`)
    .join("; ");

  try {
    const paper = await callMistralStructured({
      model: "mistral-small-latest",
      systemPrompt:
        "You are Inundation, a school practice paper author. Return JSON matching PracticePaper: `id`, `title`, `subject`, `difficulty` ('Foundational' | 'Standard' | 'Challenge'), `totalMarks` (sum of question marks), `createdAt`, and `questions` (array of `id`, `number` '01'.., `type` 'MCQ' | 'SHORT', `marks`, `topicTag`, `prompt`, and `options` for MCQ).",
      userText: `Subject: ${parsed.data.subject}\nDifficulty: ${parsed.data.difficulty}\nQuestion count: ${parsed.data.questionCount}\nStudent weak topics: ${weakTopicsSummary}`,
      schema: PracticePaperSchema,
    });

    await updateUserStudyData(auth.session.userId, () => ({
      activePaper: paper,
    }));

    return NextResponse.json({ paper });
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
