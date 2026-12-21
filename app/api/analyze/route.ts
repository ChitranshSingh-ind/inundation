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

  const latest = await prisma.scanAnalysis.findFirst({
    where: { userId: authResult.userId },
    orderBy: { createdAt: "desc" },
  });

  const topics =
    (latest?.topics as ScannedTopic[] | undefined) ?? DEFAULT_SCAN_TOPICS;

  return NextResponse.json({ topics });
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
      systemPrompt:
        "You are Inundation, an encouraging school study analyzer. Inspect the uploaded worksheet, notes, or test images. Return JSON with key `topics` (array of 1 to 6 items), where each item has: `id`, `index` ('01', '02', ...), `subject`, `topic`, `priority` ('HIGH' | 'MED' | 'LOW'), `spottedMistakes`, and `whyReviseFirst`.",
      userText: `Analyze ${validated.images.length} uploaded school paper image(s) and rank revision priorities.`,
      images: validated.images,
      schema: MistralAnalyzeOutputSchema,
    });

    await prisma.scanAnalysis.create({
      data: {
        userId: authResult.userId,
        subject: result.topics[0]?.subject ?? "General",
        topics: result.topics,
      },
    });

    return NextResponse.json({ topics: result.topics });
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
