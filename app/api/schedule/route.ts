import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { ScheduleUpdateRequestSchema } from "@/lib/schemas";
import { DEFAULT_SCHEDULE_BLOCKS, ScheduleBlock } from "@/lib/study-types";

export async function GET() {
  const authResult = await requireApiSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  const items = await prisma.scheduleItem.findMany({
    where: { userId: authResult.userId },
    orderBy: { startTime: "asc" },
  });

  if (items.length === 0) {
    return NextResponse.json({ blocks: DEFAULT_SCHEDULE_BLOCKS });
  }

  const blocks: ScheduleBlock[] = items.map((item) => ({
    id: item.id,
    startTime: item.startTime,
    endTime: item.endTime,
    title: item.title,
    detail: item.detail,
    category: item.category,
  }));

  return NextResponse.json({ blocks });
}

export async function PUT(request: Request) {
  const authResult = await requireApiSession();
  if (authResult.errorResponse) return authResult.errorResponse;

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
        dayOfWeek: "DAILY",
        startTime: blk.startTime,
        endTime: blk.endTime,
        priority: blk.category === "REVISION" ? "P1" : "P2",
      })),
    }),
  ]);

  const savedItems = await prisma.scheduleItem.findMany({
    where: { userId: authResult.userId },
    orderBy: { startTime: "asc" },
  });

  const blocks: ScheduleBlock[] = savedItems.map((item) => ({
    id: item.id,
    startTime: item.startTime,
    endTime: item.endTime,
    title: item.title,
    detail: item.detail,
    category: item.category,
  }));

  return NextResponse.json({ blocks });
}
