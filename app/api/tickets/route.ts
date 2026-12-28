import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireApiSession } from "@/lib/api-auth";
import {
  getBugReportRecipientEmail,
  notifyOwnerOfBugTicket,
} from "@/lib/bug-notify";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { BugTicketCreateSchema } from "@/lib/schemas";

function isTableMissingError(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2021";
}

export async function GET() {
  const authResult = await requireApiSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.userId, "/api/tickets:get", 60, 60_000);
  if (rateLimited) return rateLimited;

  try {
    const rows = await prisma.bugTicket.findMany({
      where: { userId: authResult.userId },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        title: true,
        category: true,
        severity: true,
        pageUrl: true,
        description: true,
        status: true,
        adminNote: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({
      tickets: rows.map((t) => ({
        ...t,
        createdAt: t.createdAt.toISOString(),
        updatedAt: t.updatedAt.toISOString(),
      })),
    });
  } catch (err) {
    if (isTableMissingError(err)) {
      return NextResponse.json({ tickets: [], tablePending: true });
    }
    console.error("[tickets:GET]", err);
    return NextResponse.json(
      { error: "Could not load your bug tickets." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const authResult = await requireApiSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(
    authResult.userId,
    "/api/tickets",
    6,
    10 * 60_000
  );
  if (rateLimited) return rateLimited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = BugTicketCreateSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message;
    return NextResponse.json(
      { error: firstIssue ?? "Invalid bug report details." },
      { status: 400 }
    );
  }

  const reporter = await prisma.user.findUnique({
    where: { id: authResult.userId },
    select: { id: true, email: true, name: true },
  });

  if (!reporter) {
    return NextResponse.json(
      { error: "Account not found. Please sign in again." },
      { status: 401 }
    );
  }

  const nowIso = new Date().toISOString();
  let savedTicket: {
    id: string;
    title: string;
    category: string;
    severity: string;
    pageUrl: string;
    description: string;
    status: string;
    createdAt: Date;
  } | null = null;
  let tablePending = false;

  try {
    savedTicket = await prisma.bugTicket.create({
      data: {
        userId: reporter.id,
        userEmail: reporter.email,
        userName: reporter.name,
        title: parsed.data.title,
        category: parsed.data.category,
        severity: parsed.data.severity,
        pageUrl: parsed.data.pageUrl,
        description: parsed.data.description,
        userAgent: parsed.data.userAgent ?? null,
      },
      select: {
        id: true,
        title: true,
        category: true,
        severity: true,
        pageUrl: true,
        description: true,
        status: true,
        createdAt: true,
      },
    });
  } catch (err) {
    if (!isTableMissingError(err)) {
      console.error("[tickets:POST]", err);
      return NextResponse.json(
        { error: "Could not save your bug report. Please try again." },
        { status: 500 }
      );
    }
    tablePending = true;
  }

  const ticketId = savedTicket?.id ?? `unsaved-${Date.now()}`;
  const notification = await notifyOwnerOfBugTicket({
    id: ticketId,
    title: parsed.data.title,
    category: parsed.data.category,
    severity: parsed.data.severity,
    description: parsed.data.description,
    pageUrl: parsed.data.pageUrl,
    userEmail: reporter.email,
    userName: reporter.name,
    userAgent: parsed.data.userAgent ?? null,
    createdAt: savedTicket?.createdAt.toISOString() ?? nowIso,
  });

  if (savedTicket && notification.channels.length > 0) {
    await prisma.bugTicket
      .update({
        where: { id: savedTicket.id },
        data: { notifiedVia: notification.channels as Prisma.InputJsonValue },
        select: { id: true },
      })
      .catch(() => {});
  }

  return NextResponse.json(
    {
      ticket: {
        id: ticketId,
        title: parsed.data.title,
        category: parsed.data.category,
        severity: parsed.data.severity,
        pageUrl: parsed.data.pageUrl,
        description: parsed.data.description,
        status: savedTicket?.status ?? "OPEN",
        createdAt: savedTicket?.createdAt.toISOString() ?? nowIso,
      },
      notified: notification.channels.length > 0,
      channels: notification.channels,
      fallbackEmail: getBugReportRecipientEmail(),
      tablePending,
    },
    { status: 201 }
  );
}
