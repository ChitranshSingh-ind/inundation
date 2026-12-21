import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth";
import { getUserStudyData, updateUserStudyData } from "@/lib/db";
import { ScheduleUpdateRequestSchema } from "@/lib/schemas";

export async function GET() {
  const auth = await requireApiSession();
  if (auth.errorResponse) return auth.errorResponse;

  const data = await getUserStudyData(auth.session.userId);
  return NextResponse.json({ blocks: data.scheduleBlocks });
}

export async function PUT(request: Request) {
  const auth = await requireApiSession();
  if (auth.errorResponse) return auth.errorResponse;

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

  await updateUserStudyData(auth.session.userId, () => ({
    scheduleBlocks: sorted,
  }));

  return NextResponse.json({ blocks: sorted });
}
