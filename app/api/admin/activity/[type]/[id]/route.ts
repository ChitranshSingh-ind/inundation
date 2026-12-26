import { NextResponse } from "next/server";
import { recordAdminAudit } from "@/lib/admin-audit";
import { requireAdminApi } from "@/lib/admin-auth";
import { AdminActivityTypeParamSchema } from "@/lib/admin-schemas";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";

interface RouteContext {
  params: Promise<{ type: string; id: string }>;
}

export async function DELETE(_request: Request, context: RouteContext) {
  const authResult = await requireAdminApi();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.admin.id, "/api/admin/activity/delete", 30, 60_000);
  if (rateLimited) return rateLimited;

  const rawParams = await context.params;
  const parsedType = AdminActivityTypeParamSchema.safeParse(rawParams.type);
  if (!parsedType.success) {
    return NextResponse.json({ error: "Invalid activity type." }, { status: 400 });
  }

  const contentType = parsedType.data;
  const id = rawParams.id;

  if (contentType === "scan") {
    const existing = await prisma.scanAnalysis.findUnique({
      where: { id },
      select: { id: true, subject: true, user: { select: { email: true } } },
    });
    if (!existing) {
      return NextResponse.json({ error: "Scan analysis not found." }, { status: 404 });
    }
    await prisma.scanAnalysis.delete({ where: { id } });
    await recordAdminAudit({
      actor: authResult.admin,
      action: "CONTENT_DELETED",
      targetType: "SCAN",
      targetId: id,
      metadata: { ownerEmail: existing.user.email, subject: existing.subject },
    });
    return NextResponse.json({ ok: true, deletedId: id });
  }

  if (contentType === "test") {
    const existing = await prisma.practiceTest.findUnique({
      where: { id },
      select: { id: true, title: true, user: { select: { email: true } } },
    });
    if (!existing) {
      return NextResponse.json({ error: "Practice test not found." }, { status: 404 });
    }
    await prisma.practiceTest.delete({ where: { id } });
    await recordAdminAudit({
      actor: authResult.admin,
      action: "CONTENT_DELETED",
      targetType: "TEST",
      targetId: id,
      metadata: { ownerEmail: existing.user.email, title: existing.title },
    });
    return NextResponse.json({ ok: true, deletedId: id });
  }

  const existing = await prisma.gradedAttempt.findUnique({
    where: { id },
    select: { id: true, paperTitle: true, user: { select: { email: true } } },
  });
  if (!existing) {
    return NextResponse.json({ error: "Graded attempt not found." }, { status: 404 });
  }
  await prisma.gradedAttempt.delete({ where: { id } });
  await recordAdminAudit({
    actor: authResult.admin,
    action: "CONTENT_DELETED",
    targetType: "GRADE",
    targetId: id,
    metadata: { ownerEmail: existing.user.email, paperTitle: existing.paperTitle },
  });
  return NextResponse.json({ ok: true, deletedId: id });
}
