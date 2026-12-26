import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { recordAdminAudit } from "@/lib/admin-audit";
import { requireAdminApi } from "@/lib/admin-auth";
import { AdminActivityTypeParamSchema, AdminIdParamSchema } from "@/lib/admin-schemas";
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
  const parsedId = AdminIdParamSchema.safeParse(rawParams.id);
  if (!parsedType.success || !parsedId.success) {
    return NextResponse.json({ error: "Invalid activity type or ID." }, { status: 400 });
  }

  const contentType = parsedType.data;
  const id = parsedId.data;

  try {
    if (contentType === "scan") {
      const existing = await prisma.scanAnalysis.findUnique({
        where: { id },
        select: { id: true, subject: true, user: { select: { email: true } } },
      });
      if (!existing) {
        return NextResponse.json({ error: "Scan analysis not found." }, { status: 404 });
      }
      await prisma.$transaction(async (tx) => {
        await tx.scanAnalysis.delete({ where: { id } });
        await recordAdminAudit({
          actor: authResult.admin,
          action: "CONTENT_DELETED",
          targetType: "SCAN",
          targetId: id,
          metadata: { ownerEmail: existing.user.email, subject: existing.subject },
          tx,
        });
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
      await prisma.$transaction(async (tx) => {
        await tx.practiceTest.delete({ where: { id } });
        await recordAdminAudit({
          actor: authResult.admin,
          action: "CONTENT_DELETED",
          targetType: "TEST",
          targetId: id,
          metadata: { ownerEmail: existing.user.email, title: existing.title },
          tx,
        });
      });
      return NextResponse.json({ ok: true, deletedId: id });
    }

    if (contentType === "schedule") {
      const existing = await prisma.scheduleItem.findUnique({
        where: { id },
        select: { id: true, title: true, user: { select: { email: true } } },
      });
      if (!existing) {
        return NextResponse.json({ error: "Schedule item not found." }, { status: 404 });
      }
      await prisma.$transaction(async (tx) => {
        await tx.scheduleItem.delete({ where: { id } });
        await recordAdminAudit({
          actor: authResult.admin,
          action: "CONTENT_DELETED",
          targetType: "SCHEDULE",
          targetId: id,
          metadata: { ownerEmail: existing.user.email, title: existing.title },
          tx,
        });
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
    await prisma.$transaction(async (tx) => {
      await tx.gradedAttempt.delete({ where: { id } });
      await recordAdminAudit({
        actor: authResult.admin,
        action: "CONTENT_DELETED",
        targetType: "GRADE",
        targetId: id,
        metadata: { ownerEmail: existing.user.email, paperTitle: existing.paperTitle },
        tx,
      });
    });
    return NextResponse.json({ ok: true, deletedId: id });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
      return NextResponse.json({ error: "Record not found." }, { status: 404 });
    }
    console.error("[admin/activity/delete]", err);
    return NextResponse.json({ error: "Could not delete record." }, { status: 500 });
  }
}
