import { NextResponse } from "next/server";
import { z } from "zod";
import { reserveDailyQuota } from "@/lib/daily-quota";
import {
  formatMemoryForPrompt,
  getOrCreateStudentProfile,
  updateStudentProfileFields,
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
  MistralSchedulePlanOutputSchema,
  ScheduleAutoGenerateRequestSchema,
  ScheduleCreateRequestSchema,
  SchedulePatchRequestSchema,
  ScheduleUpdateRequestSchema,
} from "@/lib/schemas";
import {
  blocksOverlap,
  daysConflict,
  DEFAULT_SCHEDULE_BLOCKS,
  GradedQuestionResult,
  parseStoredScanPayload,
  ScheduleBlock,
} from "@/lib/study-types";

const ScheduleDeleteIdSchema = z.string().trim().min(1).max(64);

function mapScheduleRow(item: {
  id: string;
  startTime: string;
  endTime: string;
  title: string;
  detail: string;
  category: "FIXED" | "REVISION" | "PROTECTED";
  dayOfWeek: string;
  priority: string;
}): ScheduleBlock {
  return {
    id: item.id,
    startTime: item.startTime,
    endTime: item.endTime,
    title: item.title,
    detail: item.detail,
    category: item.category,
    dayOfWeek: item.dayOfWeek,
    priority: (["P1", "P2", "P3"].includes(item.priority)
      ? item.priority
      : "P2") as "P1" | "P2" | "P3",
  };
}

async function listUserBlocks(userId: string): Promise<ScheduleBlock[]> {
  const items = await prisma.scheduleItem.findMany({
    where: { userId },
    orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
  });
  return items.map(mapScheduleRow);
}

export async function GET() {
  const authResult = await requireApiSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.userId, "/api/schedule:get", 60, 60_000);
  if (rateLimited) return rateLimited;

  const [blocks, profile] = await Promise.all([
    listUserBlocks(authResult.userId),
    getOrCreateStudentProfile(authResult.userId).catch(() => null),
  ]);
  const obligationsNote = profile?.obligationsNote ?? "";

  if (blocks.length === 0) {
    return NextResponse.json({
      blocks: DEFAULT_SCHEDULE_BLOCKS,
      isSample: true,
      obligationsNote,
    });
  }

  return NextResponse.json({ blocks, isSample: false, obligationsNote });
}

export async function POST(request: Request) {
  const authResult = await requireApiSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  // AI Auto-Generate Revision Plan action
  if (body && typeof body === "object" && "action" in body && body.action === "autoGenerate") {
    const rateLimited = checkRateLimit(authResult.userId, "/api/schedule/ai", 8, 60_000);
    if (rateLimited) return rateLimited;

    const parsed = ScheduleAutoGenerateRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid auto-generate parameters.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const {
      replaceExistingRevision,
      preferredStartTime,
      preferredEndTime,
      sessionsPerWeek,
      obligationsPrompt,
      saveObligationsToTimetable,
    } = parsed.data;

    if (obligationsPrompt) {
      await updateStudentProfileFields(authResult.userId, {
        obligationsNote: obligationsPrompt,
      }).catch(() => {});
    }

    if (preferredStartTime >= preferredEndTime) {
      return NextResponse.json(
        { error: "Preferred study end time must be after start time." },
        { status: 400 }
      );
    }

    const [existingItems, recentScans, recentGrades] = await Promise.all([
      prisma.scheduleItem.findMany({
        where: { userId: authResult.userId },
        orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
      }),
      prisma.scanAnalysis.findMany({
        where: { userId: authResult.userId },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: { subject: true, topics: true },
      }),
      prisma.gradedAttempt.findMany({
        where: { userId: authResult.userId },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: { paperTitle: true, score: true, total: true, feedback: true, improvementPlan: true },
      }),
    ]);

    const lockedBlocks = existingItems.filter(
      (item) =>
        item.category === "FIXED" ||
        item.category === "PROTECTED" ||
        (!replaceExistingRevision && item.category === "REVISION")
    );

    const weakTopicsFromScans = recentScans.flatMap((scan) => {
      const payload = parseStoredScanPayload(scan.topics, scan.subject);
      return payload.topics
        .filter((t) => t.priority === "HIGH" || t.priority === "MED")
        .map((t) => `${t.subject}: ${t.topic} (${t.priority})`);
    });

    const weakTopicsFromGrades = recentGrades.flatMap((g) => {
      const items = Array.isArray(g.feedback)
        ? (g.feedback as unknown as GradedQuestionResult[])
        : [];
      const gaps = items
        .filter((i) => i.errorType !== "CORRECT")
        .map((i) => `${g.paperTitle} Q${i.number} (${i.errorType}): ${i.feedback}`);
      const plan = Array.isArray(g.improvementPlan)
        ? (g.improvementPlan as unknown as string[])
        : [];
      return [...gaps.slice(0, 3), ...plan.slice(0, 2)];
    });

    const weakSummary =
      [...weakTopicsFromScans, ...weakTopicsFromGrades].slice(0, 12).join("\n- ") ||
      "Core mathematics, science, and reading review (no scans/grades uploaded yet)";

    const lockedSummary =
      lockedBlocks.length > 0
        ? lockedBlocks
            .map((b) => `${b.dayOfWeek} ${b.startTime}-${b.endTime} [${b.category}] ${b.title}`)
            .join("\n")
        : "None configured yet.";

    const quota = await reserveDailyQuota(
      authResult.userId,
      "/api/schedule/auto-generate"
    );
    if (!quota.allowed) return quota.errorResponse;

    const profileMemory = await getOrCreateStudentProfile(authResult.userId)
      .then(formatMemoryForPrompt)
      .catch(() => "");

    try {
      const aiPlan = await callMistralStructured({
        model: MISTRAL_TEXT_MODEL,
        route: "/api/schedule/auto-generate",
        userId: authResult.userId,
        systemPrompt: [
          "You are Inundation, a calm, burnout-aware school study planner.",
          "Carefully read the student's obligations & energy constraints and treat EVERY obligation (sports, work, clubs, chores, tutoring, appointments, family dinners, sleep/rest, no-study windows, light days) as a HARD constraint that must NEVER be violated.",
          "Extract concrete timed obligations from the student's prompt into `obligations` (using category 'FIXED' for classes/appointments/work/clubs or 'PROTECTED' for meals/rest/family/sleep) so they are respected as blackout slots.",
          "Then propose focused 30–60 minute REVISION blocks across specific weekdays ('MON'..'SUN') that NEVER overlap any existing FIXED, PROTECTED, kept REVISION blocks, OR any extracted obligation (remember 'DAILY' applies to every weekday).",
          "Prioritize the student's weakest/recurring topics first and respect preferences like 'light Sunday' or 'no studying after 21:00'. Keep blocks inside the preferred daily window whenever possible.",
          "Return ONLY valid JSON with:",
          "- `summary`: 1-sentence encouraging rationale",
          "- `respectedNote`: brief confirmation of how the student's stated obligations & energy limits were respected",
          "- `obligations`: array of parsed timed obligations from the student's prompt (empty array if none have explicit times), each with `title`, `detail`, `category` ('FIXED'|'PROTECTED'), `dayOfWeek` ('DAILY'|'MON'..'SUN'), `startTime` ('HH:MM' 24h), `endTime` ('HH:MM' 24h)",
          "- `blocks`: array of revision items, each with `title` (concise), `detail` (specific drill or topic), `dayOfWeek` ('MON'|'TUE'|'WED'|'THU'|'FRI'|'SAT'|'SUN'), `startTime` ('HH:MM' 24h), `endTime` ('HH:MM' 24h), and `priority` ('P1'|'P2'|'P3').",
        ].join("\n"),
        userText: [
          `Target revision sessions this week: ${sessionsPerWeek}`,
          `Preferred study window: ${preferredStartTime} to ${preferredEndTime}`,
          obligationsPrompt
            ? `Student obligations, routine & energy constraints (HARD BLACKOUT RULES):\n${obligationsPrompt}`
            : "No additional obligations provided beyond the existing timetable below.",
          `Existing locked blocks (DO NOT overlap):\n${lockedSummary}`,
          profileMemory ? `Student Profile & Memory:\n${profileMemory}` : "",
          `Student weak topics & improvement plan items:\n- ${weakSummary}`,
        ]
          .filter(Boolean)
          .join("\n\n"),
        schema: MistralSchedulePlanOutputSchema,
      });

      // Deterministically validate newly parsed obligations against existing locked blocks.
      const newObligationBlocks: Array<{
        userId: string;
        title: string;
        detail: string;
        category: "FIXED" | "PROTECTED";
        dayOfWeek: string;
        startTime: string;
        endTime: string;
        priority: string;
      }> = [];

      for (const ob of aiPlan.obligations ?? []) {
        if (ob.startTime >= ob.endTime) continue;
        const obDay = ob.dayOfWeek ?? "DAILY";
        const clashesExisting = lockedBlocks.some(
          (locked) =>
            daysConflict(locked.dayOfWeek, obDay) &&
            blocksOverlap(locked.startTime, locked.endTime, ob.startTime, ob.endTime)
        );
        if (clashesExisting) continue;

        const clashesParsed = newObligationBlocks.some(
          (other) =>
            daysConflict(other.dayOfWeek, obDay) &&
            blocksOverlap(other.startTime, other.endTime, ob.startTime, ob.endTime)
        );
        if (clashesParsed) continue;

        newObligationBlocks.push({
          userId: authResult.userId,
          title: ob.title,
          detail: ob.detail || "Added from planner obligations prompt",
          category: ob.category ?? "PROTECTED",
          dayOfWeek: obDay,
          startTime: ob.startTime,
          endTime: ob.endTime,
          priority: "P2",
        });
      }

      const allBlackouts = [
        ...lockedBlocks.map((b) => ({
          dayOfWeek: b.dayOfWeek,
          startTime: b.startTime,
          endTime: b.endTime,
        })),
        ...newObligationBlocks.map((b) => ({
          dayOfWeek: b.dayOfWeek,
          startTime: b.startTime,
          endTime: b.endTime,
        })),
      ];

      // Deterministic server-side overlap filter to guarantee conflict-free schedule.
      const accepted: Array<{
        userId: string;
        title: string;
        detail: string;
        category: "REVISION";
        dayOfWeek: string;
        startTime: string;
        endTime: string;
        priority: string;
      }> = [];

      for (const candidate of aiPlan.blocks) {
        if (candidate.startTime >= candidate.endTime) continue;

        const clashesWithLocked = allBlackouts.some(
          (locked) =>
            daysConflict(locked.dayOfWeek, candidate.dayOfWeek) &&
            blocksOverlap(locked.startTime, locked.endTime, candidate.startTime, candidate.endTime)
        );
        if (clashesWithLocked) continue;

        const clashesWithAccepted = accepted.some(
          (other) =>
            daysConflict(other.dayOfWeek, candidate.dayOfWeek) &&
            blocksOverlap(other.startTime, other.endTime, candidate.startTime, candidate.endTime)
        );
        if (clashesWithAccepted) continue;

        accepted.push({
          userId: authResult.userId,
          title: candidate.title,
          detail: candidate.detail || "AI-scheduled focused revision",
          category: "REVISION",
          dayOfWeek: candidate.dayOfWeek,
          startTime: candidate.startTime,
          endTime: candidate.endTime,
          priority: candidate.priority ?? "P1",
        });
      }

      if (accepted.length === 0) {
        return NextResponse.json(
          {
            error:
              "Could not place non-overlapping revision blocks around your existing schedule and obligations. Try widening your preferred study window.",
          },
          { status: 422 }
        );
      }

      const toPersist = saveObligationsToTimetable
        ? [...newObligationBlocks, ...accepted]
        : accepted;

      await prisma.$transaction(async (tx) => {
        if (replaceExistingRevision) {
          await tx.scheduleItem.deleteMany({
            where: { userId: authResult.userId, category: "REVISION" },
          });
        }
        await tx.scheduleItem.createMany({ data: toPersist });
      });

      const blocks = await listUserBlocks(authResult.userId);
      return NextResponse.json({
        blocks,
        isSample: false,
        generatedCount: accepted.length,
        savedObligationsCount: saveObligationsToTimetable ? newObligationBlocks.length : 0,
        skippedCount: aiPlan.blocks.length - accepted.length,
        respectedNote: aiPlan.respectedNote || "",
        obligationsNote: obligationsPrompt,
        summary:
          aiPlan.summary ||
          `Scheduled ${accepted.length} conflict-free revision block(s) around your fixed and protected time.`,
      });
    } catch (err) {
      const { status, error } = getMistralHttpError(
        err,
        "Could not auto-generate a revision plan. Please try again."
      );
      return NextResponse.json({ error }, { status });
    } finally {
      await quota.release();
    }
  }

  // Standard manual create
  const rateLimited = checkRateLimit(authResult.userId, "/api/schedule", 40, 60_000);
  if (rateLimited) return rateLimited;

  const parsed = ScheduleCreateRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid schedule block.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const created = await prisma.scheduleItem.create({
    data: {
      userId: authResult.userId,
      title: parsed.data.title,
      detail: parsed.data.detail,
      category: parsed.data.category,
      dayOfWeek: parsed.data.dayOfWeek,
      startTime: parsed.data.startTime,
      endTime: parsed.data.endTime,
      priority: parsed.data.priority,
    },
  });

  const blocks = await listUserBlocks(authResult.userId);
  return NextResponse.json(
    { block: mapScheduleRow(created), blocks, isSample: false },
    { status: 201 }
  );
}

export async function PATCH(request: Request) {
  const authResult = await requireApiSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.userId, "/api/schedule", 40, 60_000);
  if (rateLimited) return rateLimited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = SchedulePatchRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid schedule update.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const existing = await prisma.scheduleItem.findFirst({
    where: { id: parsed.data.id, userId: authResult.userId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Schedule block not found." }, { status: 404 });
  }

  const nextStart = parsed.data.startTime ?? existing.startTime;
  const nextEnd = parsed.data.endTime ?? existing.endTime;
  if (nextStart >= nextEnd) {
    return NextResponse.json(
      { error: "End time must be after start time." },
      { status: 400 }
    );
  }

  const updated = await prisma.scheduleItem.update({
    where: { id: existing.id },
    data: {
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.detail !== undefined ? { detail: parsed.data.detail } : {}),
      ...(parsed.data.category !== undefined ? { category: parsed.data.category } : {}),
      ...(parsed.data.dayOfWeek !== undefined ? { dayOfWeek: parsed.data.dayOfWeek } : {}),
      ...(parsed.data.startTime !== undefined ? { startTime: parsed.data.startTime } : {}),
      ...(parsed.data.endTime !== undefined ? { endTime: parsed.data.endTime } : {}),
      ...(parsed.data.priority !== undefined ? { priority: parsed.data.priority } : {}),
    },
  });

  const blocks = await listUserBlocks(authResult.userId);
  return NextResponse.json({ block: mapScheduleRow(updated), blocks, isSample: false });
}

export async function DELETE(request: Request) {
  const authResult = await requireApiSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.userId, "/api/schedule", 40, 60_000);
  if (rateLimited) return rateLimited;

  const { searchParams } = new URL(request.url);
  let rawId = searchParams.get("id") ?? "";
  if (!rawId.trim()) {
    try {
      const body = (await request.json()) as { id?: unknown };
      if (typeof body?.id === "string") rawId = body.id;
    } catch {
      // ignore empty body
    }
  }

  const parsedId = ScheduleDeleteIdSchema.safeParse(rawId);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Valid block id is required." }, { status: 400 });
  }
  const id = parsedId.data;

  const deleted = await prisma.scheduleItem.deleteMany({
    where: { id, userId: authResult.userId },
  });
  if (deleted.count === 0) {
    return NextResponse.json({ error: "Schedule block not found." }, { status: 404 });
  }

  const blocks = await listUserBlocks(authResult.userId);
  return NextResponse.json({ ok: true, deletedId: id, blocks, isSample: false });
}

export async function PUT(request: Request) {
  const authResult = await requireApiSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.userId, "/api/schedule", 40, 60_000);
  if (rateLimited) return rateLimited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = ScheduleUpdateRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid schedule blocks.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const sorted = [...parsed.data.blocks].sort((a, b) =>
    a.startTime.localeCompare(b.startTime)
  );

  await prisma.$transaction([
    prisma.scheduleItem.deleteMany({
      where: { userId: authResult.userId },
    }),
    prisma.scheduleItem.createMany({
      data: sorted.map((blk) => ({
        userId: authResult.userId,
        title: blk.title,
        detail: blk.detail,
        category: blk.category,
        dayOfWeek: blk.dayOfWeek || "DAILY",
        startTime: blk.startTime,
        endTime: blk.endTime,
        priority: blk.priority || (blk.category === "REVISION" ? "P1" : "P2"),
      })),
    }),
  ]);

  const blocks = await listUserBlocks(authResult.userId);
  return NextResponse.json({ blocks, isSample: false });
}
