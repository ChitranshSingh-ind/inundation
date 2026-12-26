import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireAdminApi } from "@/lib/admin-auth";
import { AdminTicketsQuerySchema } from "@/lib/admin-schemas";
import { getConfiguredBugChannels, getBugReportRecipientEmail } from "@/lib/bug-notify";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const authResult = await requireAdminApi();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.admin.id, "/api/admin/tickets", 60, 60_000);
  if (rateLimited) return rateLimited;

  const { searchParams } = new URL(request.url);
  const parsed = AdminTicketsQuerySchema.safeParse({
    status: searchParams.get("status") ?? undefined,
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

  const { status, q, page, limit } = parsed.data;
  const where: Prisma.BugTicketWhereInput = {};
  if (status !== "ALL") where.status = status;
  if (q) {
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
      { userEmail: { contains: q, mode: "insensitive" } },
    ];
  }

  try {
    const [total, rows] = await Promise.all([
      prisma.bugTicket.count({ where }),
      prisma.bugTicket.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          userId: true,
          userEmail: true,
          userName: true,
          title: true,
          category: true,
          severity: true,
          pageUrl: true,
          description: true,
          userAgent: true,
          status: true,
          adminNote: true,
          notifiedVia: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
    ]);

    return NextResponse.json({
      tickets: rows.map((t) => ({
        ...t,
        notifiedVia: Array.isArray(t.notifiedVia) ? t.notifiedVia : [],
        createdAt: t.createdAt.toISOString(),
        updatedAt: t.updatedAt.toISOString(),
      })),
      notifications: {
        channels: getConfiguredBugChannels(),
        recipientEmail: getBugReportRecipientEmail(),
      },
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2021") {
      return NextResponse.json({
        tickets: [],
        tablePending: true,
        notifications: {
          channels: getConfiguredBugChannels(),
          recipientEmail: getBugReportRecipientEmail(),
        },
        pagination: { total: 0, page: 1, limit, totalPages: 1 },
      });
    }
    console.error("[admin/tickets:GET]", err);
    return NextResponse.json({ error: "Failed to load bug tickets." }, { status: 500 });
  }
}
