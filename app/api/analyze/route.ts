import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { reserveDailyQuota } from "@/lib/daily-quota";
import {
  formatMemoryForPrompt,
  getOrCreateStudentProfile,
  recordScanInMemory,
} from "@/lib/student-memory";
import { requireApiSession } from "@/lib/api-auth";
import {
  callMistralStructured,
  getMistralHttpError,
  MISTRAL_VISION_MODEL,
} from "@/lib/mistral";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { MistralAnalyzeOutputSchema } from "@/lib/schemas";
import {
  computeDifficultyBreakdown,
  DEFAULT_SCAN_DIFFICULTY,
  DEFAULT_SCAN_FOCUS,
  DEFAULT_SCAN_SUMMARY,
  DEFAULT_SCAN_TOPICS,
  parseStoredScanPayload,
  ScannedTopic,
  ScanHistoryItem,
  StoredScanPayloadV2,
} from "@/lib/study-types";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  matchesMagicBytes,
  MAX_IMAGE_BYTES,
  ValidatedImage,
  validateUploadedImages,
} from "@/lib/upload-validation";
import { z } from "zod";

const Base64AnalyzeRequestSchema = z.object({
  subject: z.string().trim().max(80).optional(),
  imageBase64: z.string().min(16).max(12_000_000),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  fileName: z.string().trim().max(120).optional().default("uploaded-scan.png"),
});

export async function GET() {
  const authResult = await requireApiSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.userId, "/api/analyze:get", 60, 60_000);
  if (rateLimited) return rateLimited;

  const rows = await prisma.scanAnalysis.findMany({
    where: { userId: authResult.userId },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: {
      id: true,
      subject: true,
      topics: true,
      createdAt: true,
    },
  });

  if (rows.length === 0) {
    return NextResponse.json({
      subject: "Mixed Study Set",
      summary: DEFAULT_SCAN_SUMMARY,
      difficultyBreakdown: DEFAULT_SCAN_DIFFICULTY,
      recommendedFocus: DEFAULT_SCAN_FOCUS,
      topics: DEFAULT_SCAN_TOPICS,
      activeScanId: null,
      isSample: true,
      history: [],
    });
  }

  const history: ScanHistoryItem[] = rows.map((row) => {
    const parsed = parseStoredScanPayload(row.topics, row.subject);
    return {
      id: row.id,
      subject: row.subject,
      summary: parsed.summary,
      difficultyBreakdown: parsed.difficultyBreakdown,
      recommendedFocus: parsed.recommendedFocus,
      topics: parsed.topics,
      createdAt: row.createdAt.toISOString(),
    };
  });

  const latest = history[0];
  return NextResponse.json({
    subject: latest.subject,
    summary: latest.summary,
    difficultyBreakdown: latest.difficultyBreakdown,
    recommendedFocus: latest.recommendedFocus,
    topics: latest.topics,
    activeScanId: latest.id,
    isSample: false,
    history,
  });
}

export async function POST(request: Request) {
  const authResult = await requireApiSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.userId, "/api/analyze", 10, 60_000);
  if (rateLimited) return rateLimited;

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > 22 * 1024 * 1024) {
    return NextResponse.json(
      { error: "Request payload exceeds the 22 MB upload limit." },
      { status: 413 }
    );
  }

  const contentType = request.headers.get("content-type") ?? "";
  let images: ValidatedImage[] = [];
  let requestedSubject = "";

  if (contentType.includes("application/json")) {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }
    const parsedBody = Base64AnalyzeRequestSchema.safeParse(body);
    if (!parsedBody.success) {
      return NextResponse.json(
        { error: "Invalid base64 image payload.", details: parsedBody.error.flatten() },
        { status: 400 }
      );
    }
    const { imageBase64, mimeType, fileName, subject } = parsedBody.data;
    if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
      return NextResponse.json(
        { error: "Only JPEG, PNG, and WebP images are supported." },
        { status: 400 }
      );
    }
    const stripped = imageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "");
    const buffer = Buffer.from(stripped, "base64");
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        { error: "Uploaded image must be non-empty and under 8 MB." },
        { status: 413 }
      );
    }
    if (!matchesMagicBytes(buffer, mimeType)) {
      return NextResponse.json(
        { error: "Image data does not match the declared file header." },
        { status: 400 }
      );
    }
    images = [
      {
        mimeType,
        base64: buffer.toString("base64"),
        fileName,
        byteLength: buffer.byteLength,
      },
    ];
    requestedSubject = subject ?? "";
  } else {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json(
        { error: "Expected multipart/form-data with image files or JSON base64 payload." },
        { status: 400 }
      );
    }

    requestedSubject = String(formData.get("subject") ?? "").trim().slice(0, 80);
    const rawFiles = formData
      .getAll("files")
      .filter((item): item is File => item instanceof File);

    const validated = await validateUploadedImages(rawFiles);
    if (validated.errorResponse) return validated.errorResponse;
    images = validated.images;
  }

  const quota = await reserveDailyQuota(authResult.userId, "/api/analyze");
  if (!quota.allowed) return quota.errorResponse;

  const profileMemory = await getOrCreateStudentProfile(authResult.userId)
    .then(formatMemoryForPrompt)
    .catch(() => "");

  try {
    const result = await callMistralStructured({
      model: MISTRAL_VISION_MODEL,
      route: "/api/analyze",
      userId: authResult.userId,
      systemPrompt: [
        "You are Inundation, an encouraging school study analyzer.",
        "Inspect the uploaded worksheet, syllabus, notes, or returned test images.",
        "Return ONLY JSON with:",
        "- `subject`: overall subject string",
        "- `summary`: 1-2 sentence overview of what was scanned and overall mastery level",
        "- `difficultyBreakdown`: `{ easy: number, medium: number, hard: number }` percentages summing to ~100",
        "- `recommendedFocus`: array of 2-4 concise study focus recommendations",
        "- `testMakerHabits`: array of 1-4 concise observations about the teacher/test-maker's style (e.g., 'loves sign-trap factoring MCQs', 'combines word problems with formula derivations', 'tests boundary/edge cases like D < 0')",
        "- `markPatterns`: array of 1-3 short mark-allocation observations if visible (e.g., 'MCQs 2-3m, derivations 4-6m')",
        "- `topics`: array of 1 to 6 items, each with: `id`, `index` ('01', '02', ...), `subject`, `topic`, `priority` ('HIGH' | 'MED' | 'LOW'), `importance` (integer 1-100), `difficulty` ('easy' | 'medium' | 'hard'), `keyPoints` (array of 2-4 concise bullet concepts), `spottedMistakes`, and `whyReviseFirst`.",
      ].join("\n"),
      userText: [
        requestedSubject ? `Student-provided subject/title: ${requestedSubject}` : "Detect subject automatically from images.",
        profileMemory ? `Existing student profile & memory:\n${profileMemory}` : "",
        `Analyze ${images.length} uploaded school paper/syllabus image(s) and extract structured revision priorities plus test-maker style habits.`,
      ]
        .filter(Boolean)
        .join("\n\n"),
      images,
      schema: MistralAnalyzeOutputSchema,
    });

    const resolvedSubject =
      requestedSubject ||
      result.subject ||
      result.topics[0]?.subject ||
      "General Studies";

    const normalizedTopics: ScannedTopic[] = result.topics.map((t, idx) => ({
      id: `topic-${Date.now()}-${idx + 1}`,
      index: String(idx + 1).padStart(2, "0"),
      subject: t.subject || resolvedSubject,
      topic: t.topic,
      priority: t.priority,
      importance:
        typeof t.importance === "number"
          ? Math.max(1, Math.min(100, Math.round(t.importance)))
          : t.priority === "HIGH"
            ? 85
            : t.priority === "MED"
              ? 55
              : 30,
      difficulty:
        t.difficulty ??
        (t.priority === "HIGH" ? "hard" : t.priority === "LOW" ? "easy" : "medium"),
      keyPoints: Array.isArray(t.keyPoints) ? t.keyPoints : [],
      spottedMistakes: t.spottedMistakes,
      whyReviseFirst: t.whyReviseFirst,
    }));

    const difficultyBreakdown =
      result.difficultyBreakdown ?? computeDifficultyBreakdown(normalizedTopics);
    const recommendedFocus =
      result.recommendedFocus && result.recommendedFocus.length > 0
        ? result.recommendedFocus
        : normalizedTopics
            .filter((t) => t.priority === "HIGH")
            .slice(0, 3)
            .map((t) => `Review ${t.topic}: ${t.whyReviseFirst}`);
    const summary =
      result.summary ||
      `Analyzed ${normalizedTopics.length} topic(s) for ${resolvedSubject}. Focus first on high-priority gaps.`;

    const envelope: StoredScanPayloadV2 = {
      version: 2,
      summary,
      difficultyBreakdown,
      recommendedFocus,
      topics: normalizedTopics,
    };

    const saved = await prisma.scanAnalysis.create({
      data: {
        userId: authResult.userId,
        subject: resolvedSubject,
        topics: envelope as unknown as Prisma.InputJsonValue,
      },
      select: { id: true, subject: true, createdAt: true },
    });

    await recordScanInMemory({
      userId: authResult.userId,
      subject: resolvedSubject,
      topics: normalizedTopics,
      difficultyBreakdown,
      testMakerHabits: result.testMakerHabits,
      markPatterns: result.markPatterns,
    }).catch((memErr) => {
      console.error("[student-memory:scan]", memErr);
    });

    const scan: ScanHistoryItem = {
      id: saved.id,
      subject: saved.subject,
      summary,
      difficultyBreakdown,
      recommendedFocus,
      topics: normalizedTopics,
      createdAt: saved.createdAt.toISOString(),
    };

    return NextResponse.json({
      subject: scan.subject,
      summary: scan.summary,
      difficultyBreakdown: scan.difficultyBreakdown,
      recommendedFocus: scan.recommendedFocus,
      topics: scan.topics,
      isSample: false,
      activeScanId: scan.id,
      scan,
    });
  } catch (err) {
    const { status, error } = getMistralHttpError(
      err,
      "Could not analyze the uploaded papers. Please try again with a clearer, well-lit photo."
    );
    return NextResponse.json({ error }, { status });
  } finally {
    await quota.release();
  }
}
