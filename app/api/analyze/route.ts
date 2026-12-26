import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/api-auth";
import { callMistralStructured } from "@/lib/mistral";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { MistralAnalyzeOutputSchema } from "@/lib/schemas";
import { DEFAULT_SCAN_TOPICS, ScannedTopic } from "@/lib/study-types";
import { validateUploadedImages } from "@/lib/upload-validation";

export async function GET() {
  const authResult = await requireApiSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  const history = await prisma.scanAnalysis.findMany({
    where: { userId: authResult.userId },
    orderBy: { createdAt: "desc" },
    take: 15,
    select: {
      id: true,
      subject: true,
      topics: true,
      createdAt: true,
    },
  });

  if (history.length === 0) {
    return NextResponse.json({
      topics: DEFAULT_SCAN_TOPICS,
      isSample: true,
      history: [],
    });
  }

  return NextResponse.json({
    topics: history[0].topics as unknown as ScannedTopic[],
    activeScanId: history[0].id,
    isSample: false,
    history: history.map((item) => ({
      id: item.id,
      subject: item.subject,
      topics: item.topics as unknown as ScannedTopic[],
      createdAt: item.createdAt.toISOString(),
    })),
  });
}

export async function POST(request: Request) {
  const authResult = await requireApiSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.userId, "/api/analyze", 10, 60_000);
  if (rateLimited) return rateLimited;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart/form-data with image files." },
      { status: 400 }
    );
  }

  const rawFiles = formData
    .getAll("files")
    .filter((item): item is File => item instanceof File);

  const validated = await validateUploadedImages(rawFiles);
  if (validated.errorResponse) return validated.errorResponse;

  try {
    const result = await callMistralStructured({
      model: "pixtral-12b-2409",
      route: "/api/analyze",
      userId: authResult.userId,
      systemPrompt:
        "You are Inundation, an encouraging school study analyzer. Inspect the uploaded worksheet, notes, or test images. Return JSON with key `topics` (array of 1 to 6 items), where each item has: `id`, `index` ('01', '02', ...), `subject`, `topic`, `priority` ('HIGH' | 'MED' | 'LOW'), `spottedMistakes`, and `whyReviseFirst`.",
      userText: `Analyze ${validated.images.length} uploaded school paper image(s) and rank revision priorities.`,
      images: validated.images,
      schema: MistralAnalyzeOutputSchema,
    });

    const normalizedTopics: ScannedTopic[] = result.topics.map((t, idx) => ({
      ...t,
      id: `topic-${Date.now()}-${idx + 1}`,
      index: String(idx + 1).padStart(2, "0"),
    }));

    const saved = await prisma.scanAnalysis.create({
      data: {
        userId: authResult.userId,
        subject: normalizedTopics[0]?.subject ?? "General",
        topics: normalizedTopics,
      },
      select: { id: true, subject: true, createdAt: true },
    });

    return NextResponse.json({
      topics: normalizedTopics,
      isSample: false,
      activeScanId: saved.id,
      scan: {
        id: saved.id,
        subject: saved.subject,
        topics: normalizedTopics,
        createdAt: saved.createdAt.toISOString(),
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
      { error: "Could not analyze the uploaded papers. Please try again with a clearer photo." },
      { status: 502 }
    );
  }
}
