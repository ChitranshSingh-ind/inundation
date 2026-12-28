import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { requireApiSession } from "@/lib/api-auth";
import { getDailyQuotaStatus, reserveDailyQuota } from "@/lib/daily-quota";
import {
  callMistralStructured,
  getMistralHttpError,
  MISTRAL_TEXT_MODEL,
} from "@/lib/mistral";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  MistralPredictTestOutputSchema,
  PredictTestRequestSchema,
} from "@/lib/schemas";
import {
  formatMemoryForPrompt,
  getOrCreateStudentProfile,
} from "@/lib/student-memory";
import { parseStoredScanPayload, type GradedQuestionResult } from "@/lib/study-types";

export interface PredictionPayload {
  summary: string;
  predictedDifficultyMix: { easy: number; medium: number; hard: number };
  predictedTopics: Array<{
    topic: string;
    likelihoodPct: number;
    expectedFormat: "MCQ" | "SHORT" | "LONG" | "MIXED";
    expectedMarks: number;
    teacherAngle: string;
    studentStatus: "WEAK" | "SHAKY" | "STRONG";
  }>;
  likelyTraps: string[];
  predictedQuestions: Array<{
    type: "MCQ" | "SHORT" | "LONG";
    marks: number;
    topicTag: string;
    prompt: string;
  }>;
  gamePlan: string[];
  basisScans: number;
  basisGrades: number;
}

export interface PredictionDTO {
  id: string;
  subject: string;
  examTitle: string;
  confidence: "LOW" | "MEDIUM" | "HIGH";
  readinessScore: number;
  payload: PredictionPayload;
  createdAt: string;
}

function mapPredictionRow(row: {
  id: string;
  subject: string;
  examTitle: string;
  confidence: string;
  readinessScore: number;
  payload: unknown;
  createdAt: Date;
}): PredictionDTO {
  const conf =
    row.confidence === "HIGH" || row.confidence === "LOW"
      ? row.confidence
      : "MEDIUM";
  return {
    id: row.id,
    subject: row.subject,
    examTitle: row.examTitle,
    confidence: conf,
    readinessScore: row.readinessScore,
    payload: row.payload as PredictionPayload,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function GET() {
  const authResult = await requireApiSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.userId, "/api/predict:get", 60, 60_000);
  if (rateLimited) return rateLimited;

  const [rows, scans, tests, grades, studentProfile, quota] = await Promise.all([
    prisma.testPrediction.findMany({
      where: { userId: authResult.userId },
      orderBy: { createdAt: "desc" },
      take: 15,
      select: {
        id: true,
        subject: true,
        examTitle: true,
        confidence: true,
        readinessScore: true,
        payload: true,
        createdAt: true,
      },
    }),
    prisma.scanAnalysis.findMany({
      where: { userId: authResult.userId },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { subject: true, topics: true },
    }),
    prisma.practiceTest.findMany({
      where: { userId: authResult.userId },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { subject: true },
    }),
    prisma.gradedAttempt.count({ where: { userId: authResult.userId } }),
    getOrCreateStudentProfile(authResult.userId).catch(() => null),
    getDailyQuotaStatus(authResult.userId).catch(() => null),
  ]);

  const subjectSet = new Set<string>();
  for (const s of scans) {
    const parsed = parseStoredScanPayload(s.topics, s.subject);
    for (const t of parsed.topics) {
      if (t.subject?.trim()) subjectSet.add(t.subject.trim());
    }
  }
  for (const t of tests) {
    if (t.subject?.trim()) subjectSet.add(t.subject.trim());
  }

  return NextResponse.json({
    predictions: rows.map(mapPredictionRow),
    latest: rows[0] ? mapPredictionRow(rows[0]) : null,
    availableSubjects: [...subjectSet].slice(0, 12),
    basis: {
      scans: scans.length,
      tests: tests.length,
      grades,
    },
    studentProfile,
    quota,
  });
}

export async function POST(request: Request) {
  const authResult = await requireApiSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.userId, "/api/predict", 8, 60_000);
  if (rateLimited) return rateLimited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = PredictTestRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid prediction request." },
      { status: 400 }
    );
  }

  const { subject, examTitle, syllabusNotes } = parsed.data;

  const [studentProfile, scans, grades, totalTests] = await Promise.all([
    getOrCreateStudentProfile(authResult.userId).catch(() => null),
    prisma.scanAnalysis.findMany({
      where: { userId: authResult.userId },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { subject: true, topics: true, createdAt: true },
    }),
    prisma.gradedAttempt.findMany({
      where: { userId: authResult.userId },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { paperTitle: true, score: true, total: true, feedback: true, createdAt: true },
    }),
    prisma.practiceTest.count({ where: { userId: authResult.userId } }),
  ]);

  const profileMemory = studentProfile ? formatMemoryForPrompt(studentProfile) : "";

  const scanDigest = scans
    .map((s) => {
      const payload = parseStoredScanPayload(s.topics, s.subject);
      const topicBits = payload.topics
        .map((t) => `${t.topic} [${t.priority}, ${t.difficulty ?? "medium"}]: ${t.spottedMistakes}`)
        .join("; ");
      return `- Scan "${s.subject}" (${s.createdAt.toISOString().slice(0, 10)}): ${topicBits}`;
    })
    .join("\n");

  const gradeDigest = grades
    .map((g) => {
      const rows = Array.isArray(g.feedback)
        ? (g.feedback as unknown as GradedQuestionResult[])
        : [];
      const misses = rows
        .filter((r) => r.errorType !== "CORRECT")
        .map((r) => `Q${r.number} (${r.errorType})`)
        .join(", ");
      const pct = g.total > 0 ? Math.round((g.score / g.total) * 100) : 0;
      return `- Grade "${g.paperTitle}": ${g.score}/${g.total} (${pct}%)${misses ? ` · missed: ${misses}` : ""}`;
    })
    .join("\n");

  const evidenceCount = scans.length + grades.length;

  const quota = await reserveDailyQuota(authResult.userId, "/api/predict");
  if (!quota.allowed) return quota.errorResponse;

  try {
    const aiResult = await callMistralStructured({
      model: MISTRAL_TEXT_MODEL,
      route: "/api/predict",
      userId: authResult.userId,
      systemPrompt: [
        "You are Inundation, an expert exam strategist predicting a student's next school test.",
        "Base your forecast on the student's longitudinal profile, learned test-maker habits, past scans, and graded performance.",
        "Be honest about confidence when few past papers exist, and highlight high-probability topics, teacher traps, mark allocations, and realistic sample prompts.",
        "Write math cleanly in plain/Unicode notation (e.g., x² + x - 6 = 0, √3, ±, Δ = b² - 4ac). Never wrap formulas in $...$ or $$...$$ LaTeX delimiters.",
        "Return ONLY valid JSON with:",
        "- `examTitle`: concise predicted exam title",
        "- `subject`: subject string",
        "- `confidence`: 'LOW' | 'MEDIUM' | 'HIGH'",
        "- `readinessScore`: integer 0-100 reflecting how prepared the student is right now",
        "- `summary`: 2-sentence executive prediction briefing",
        "- `predictedDifficultyMix`: `{ easy, medium, hard }` percentages summing to ~100",
        "- `predictedTopics`: 2-8 items each with `topic`, `likelihoodPct` (1-100), `expectedFormat` ('MCQ'|'SHORT'|'LONG'|'MIXED'), `expectedMarks` (int), `teacherAngle` (why/how the test-maker will ask it), `studentStatus` ('WEAK'|'SHAKY'|'STRONG')",
        "- `likelyTraps`: 1-6 concise trap/trick patterns to watch out for",
        "- `predictedQuestions`: 2-6 realistic sample prompts with `type`, `marks`, `topicTag`, `prompt`",
        "- `gamePlan`: 2-6 actionable 48-hour prep steps",
      ].join("\n"),
      userText: [
        `Target subject: ${subject}`,
        examTitle ? `Upcoming exam name: ${examTitle}` : "",
        syllabusNotes ? `Syllabus / teacher hints:\n${syllabusNotes}` : "",
        profileMemory ? `Longitudinal Student Profile & Test-Maker Memory:\n${profileMemory}` : "",
        scanDigest ? `Past Scanned Papers (${scans.length}):\n${scanDigest}` : "No past scanned papers uploaded yet.",
        gradeDigest ? `Past Graded Attempts (${grades.length}):\n${gradeDigest}` : "No graded attempts yet.",
        `Total practice tests taken/generated: ${totalTests}`,
      ]
        .filter(Boolean)
        .join("\n\n"),
      schema: MistralPredictTestOutputSchema,
    });

    // Enforce honest confidence cap server-side based on actual historical data depth.
    const honestConfidence: "LOW" | "MEDIUM" | "HIGH" =
      evidenceCount < 2
        ? "LOW"
        : evidenceCount < 5 && aiResult.confidence === "HIGH"
          ? "MEDIUM"
          : aiResult.confidence;

    const readinessScore = Math.max(0, Math.min(100, Math.round(aiResult.readinessScore)));

    const payload: PredictionPayload = {
      summary: aiResult.summary,
      predictedDifficultyMix: aiResult.predictedDifficultyMix,
      predictedTopics: aiResult.predictedTopics
        .map((t) => ({
          ...t,
          likelihoodPct: Math.max(1, Math.min(100, Math.round(t.likelihoodPct))),
        }))
        .sort((a, b) => b.likelihoodPct - a.likelihoodPct),
      likelyTraps: aiResult.likelyTraps,
      predictedQuestions: aiResult.predictedQuestions,
      gamePlan: aiResult.gamePlan,
      basisScans: scans.length,
      basisGrades: grades.length,
    };

    const saved = await prisma.testPrediction.create({
      data: {
        userId: authResult.userId,
        subject: aiResult.subject || subject,
        examTitle: examTitle || aiResult.examTitle,
        confidence: honestConfidence,
        readinessScore,
        payload: payload as unknown as Prisma.InputJsonValue,
      },
      select: {
        id: true,
        subject: true,
        examTitle: true,
        confidence: true,
        readinessScore: true,
        payload: true,
        createdAt: true,
      },
    });

    const quota = await getDailyQuotaStatus(authResult.userId).catch(() => null);
    return NextResponse.json({
      prediction: mapPredictionRow(saved),
      quota,
    });
  } catch (err) {
    const { status, error } = getMistralHttpError(
      err,
      "Could not generate a next-test prediction right now. Please try again."
    );
    return NextResponse.json({ error }, { status });
  } finally {
    await quota.release();
  }
}
