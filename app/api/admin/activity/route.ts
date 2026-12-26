import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { requireAdminApi } from "@/lib/admin-auth";
import { AdminActivityQuerySchema } from "@/lib/admin-schemas";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { parseStoredScanPayload } from "@/lib/study-types";

export async function GET(request: Request) {
  const authResult = await requireAdminApi();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.admin.id, "/api/admin/activity", 60, 60_000);
  if (rateLimited) return rateLimited;

  const { searchParams } = new URL(request.url);
  const parsed = AdminActivityQuerySchema.safeParse({
    type: searchParams.get("type") ?? undefined,
    q: searchParams.get("q") ?? undefined,
    page: searchParams.get("page") ?? undefined,
    limit: searchParams.get("limit") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid query parameters.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { type, q, page, limit } = parsed.data;
  const skip = (page - 1) * limit;

  if (type === "scans") {
    const where: Prisma.ScanAnalysisWhereInput = q
      ? {
          OR: [
            { subject: { contains: q, mode: "insensitive" } },
            { user: { email: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {};

    const [total, rows] = await Promise.all([
      prisma.scanAnalysis.count({ where }),
      prisma.scanAnalysis.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        select: {
          id: true,
          subject: true,
          topics: true,
          createdAt: true,
          user: { select: { id: true, name: true, email: true } },
        },
      }),
    ]);

    return NextResponse.json({
      type,
      items: rows.map((r) => {
        const parsedScan = parseStoredScanPayload(r.topics, r.subject);
        return {
          id: r.id,
          title: r.subject,
          subtitle: `${parsedScan.topics.length} topic(s)`,
          user: r.user,
          payload: parsedScan,
          createdAt: r.createdAt.toISOString(),
        };
      }),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  }

  if (type === "tests") {
    const where: Prisma.PracticeTestWhereInput = q
      ? {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { subject: { contains: q, mode: "insensitive" } },
            { user: { email: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {};

    const [total, rows] = await Promise.all([
      prisma.practiceTest.count({ where }),
      prisma.practiceTest.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        select: {
          id: true,
          title: true,
          subject: true,
          difficulty: true,
          totalMarks: true,
          questions: true,
          createdAt: true,
          user: { select: { id: true, name: true, email: true } },
        },
      }),
    ]);

    return NextResponse.json({
      type,
      items: rows.map((r) => ({
        id: r.id,
        title: r.title,
        subtitle: `${r.subject} · ${r.difficulty} · ${r.totalMarks} marks`,
        user: r.user,
        payload: r.questions,
        createdAt: r.createdAt.toISOString(),
      })),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  }

  if (type === "schedules") {
    const where: Prisma.ScheduleItemWhereInput = q
      ? {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { detail: { contains: q, mode: "insensitive" } },
            { user: { email: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {};

    const [total, rows] = await Promise.all([
      prisma.scheduleItem.count({ where }),
      prisma.scheduleItem.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        select: {
          id: true,
          title: true,
          detail: true,
          category: true,
          dayOfWeek: true,
          startTime: true,
          endTime: true,
          priority: true,
          createdAt: true,
          user: { select: { id: true, name: true, email: true } },
        },
      }),
    ]);

    return NextResponse.json({
      type,
      items: rows.map((r) => ({
        id: r.id,
        title: r.title,
        subtitle: `${r.startTime}–${r.endTime} · ${r.category} · ${r.dayOfWeek}`,
        user: r.user,
        payload: {
          detail: r.detail,
          category: r.category,
          dayOfWeek: r.dayOfWeek,
          priority: r.priority,
          startTime: r.startTime,
          endTime: r.endTime,
        },
        createdAt: r.createdAt.toISOString(),
      })),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  }

  const where: Prisma.GradedAttemptWhereInput = q
    ? {
        OR: [
          { paperTitle: { contains: q, mode: "insensitive" } },
          { user: { email: { contains: q, mode: "insensitive" } } },
        ],
      }
    : {};

  const [total, rows] = await Promise.all([
    prisma.gradedAttempt.count({ where }),
    prisma.gradedAttempt.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      select: {
        id: true,
        paperTitle: true,
        score: true,
        total: true,
        feedback: true,
        improvementPlan: true,
        createdAt: true,
        user: { select: { id: true, name: true, email: true } },
      },
    }),
  ]);

  return NextResponse.json({
    type,
    items: rows.map((r) => ({
      id: r.id,
      title: r.paperTitle,
      subtitle: `Score ${r.score}/${r.total}`,
      user: r.user,
      payload: { feedback: r.feedback, improvementPlan: r.improvementPlan },
      createdAt: r.createdAt.toISOString(),
    })),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
}
