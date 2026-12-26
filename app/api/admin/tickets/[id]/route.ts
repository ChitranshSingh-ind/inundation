import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { recordAdminAudit } from "@/lib/admin-audit";
import { requireAdminApi } from "@/lib/admin-auth";
import { AdminIdParamSchema, AdminTicketPatchSchema } from "@/lib/admin-schemas";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  const authResult = await requireAdminApi();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.admin.id, "/api/admin/tickets/mutate", 30, 60_000);
  if (rateLimited) return rateLimited;

  const rawParams = await context.params;
  const parsedId = AdminIdParamSchema.safeParse(rawParams.id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Invalid ticket ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = AdminTicketPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid ticket update payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  if (parsed.data.status === undefined && parsed.data.adminNote === undefined) {
    return NextResponse.json(
      { error: "Provide a status or adminNote to update." },
      { status: 400 }
    );
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.bugTicket.findUnique({
        where: { id: parsedId.data },
        select: { id: true, status: true, title: true },
      });
      if (!existing) return null;

      const row = await tx.bugTicket.update({
        where: { id: existing.id },
        data: {
          ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
          ...(parsed.data.adminNote !== undefined ? { adminNote: parsed.data.adminNote } : {}),
        },
        select: {
          id: true,
          status: true,
          adminNote: true,
          updatedAt: true,
        },
      });

      await recordAdminAudit({
        actor: authResult.admin,
        action: "TICKET_UPDATED",
        targetType: "TICKET",
        targetId: row.id,
        metadata: {
          title: existing.title,
          previousStatus: existing.status,
          newStatus: row.status,
        },
        tx,
      });

      return row;
    });

    if (!updated) {
      return NextResponse.json({ error: "Bug ticket not found." }, { status: 404 });
    }

    return NextResponse.json({
      ticket: {
        ...updated,
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
      return NextResponse.json({ error: "Bug ticket not found." }, { status: 404 });
    }
    console.error("[admin/tickets/[id]:PATCH]", err);
    return NextResponse.json({ error: "Could not update ticket." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const authResult = await requireAdminApi();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.admin.id, "/api/admin/tickets/delete", 20, 60_000);
  if (rateLimited) return rateLimited;

  const rawParams = await context.params;
  const parsedId = AdminIdParamSchema.safeParse(rawParams.id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Invalid ticket ID." }, { status: 400 });
  }

  try {
    const deleted = await prisma.$transaction(async (tx) => {
      const existing = await tx.bugTicket.findUnique({
        where: { id: parsedId.data },
        select: { id: true, title: true, userEmail: true },
      });
      if (!existing) return null;

      await tx.bugTicket.delete({ where: { id: existing.id } });
      await recordAdminAudit({
        actor: authResult.admin,
        action: "TICKET_DELETED",
        targetType: "TICKET",
        targetId: existing.id,
        metadata: { title: existing.title, reporterEmail: existing.userEmail },
        tx,
      });

      return existing;
    });

    if (!deleted) {
      return NextResponse.json({ error: "Bug ticket not found." }, { status: 404 });
    }

    return NextResponse.json({ ok: true, deletedId: deleted.id });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
      return NextResponse.json({ error: "Bug ticket not found." }, { status: 404 });
    }
    console.error("[admin/tickets/[id]:DELETE]", err);
    return NextResponse.json({ error: "Could not delete ticket." }, { status: 500 });
  }
}
