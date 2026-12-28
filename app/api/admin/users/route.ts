import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { requireAdminApi } from "@/lib/admin-auth";
import { AdminUsersQuerySchema } from "@/lib/admin-schemas";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const authResult = await requireAdminApi();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.admin.id, "/api/admin/users", 60, 60_000);
  if (rateLimited) return rateLimited;

  const { searchParams } = new URL(request.url);
  const parsed = AdminUsersQuerySchema.safeParse({
    q: searchParams.get("q") ?? undefined,
    role: searchParams.get("role") ?? undefined,
    status: searchParams.get("status") ?? undefined,
    page: searchParams.get("page") ?? undefined,
    limit: searchParams.get("limit") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid query parameters.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { q, role, status, page, limit } = parsed.data;
  const where: Prisma.UserWhereInput = {};

  if (q) {
    where.OR = [
      { email: { contains: q, mode: "insensitive" } },
      { name: { contains: q, mode: "insensitive" } },
    ];
  }
  if (role !== "ALL") {
    where.role = role;
  }
  if (status === "ACTIVE") {
    where.suspendedAt = null;
  } else if (status === "SUSPENDED") {
    where.suspendedAt = { not: null };
  }

  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        quotaExempt: true,
        suspendedAt: true,
        lastSignInAt: true,
        passwordHash: true,
        createdAt: true,
        updatedAt: true,
        accounts: { select: { provider: true } },
        _count: {
          select: {
            scanAnalyses: true,
            practiceTests: true,
            gradedAttempts: true,
            scheduleItems: true,
          },
        },
      },
    }),
  ]);

  const users = rows.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    quotaExempt: u.quotaExempt,
    suspendedAt: u.suspendedAt?.toISOString() ?? null,
    lastSignInAt: u.lastSignInAt?.toISOString() ?? null,
    hasPassword: Boolean(u.passwordHash),
    providers: [...new Set(u.accounts.map((a) => a.provider))],
    counts: {
      scans: u._count.scanAnalyses,
      tests: u._count.practiceTests,
      grades: u._count.gradedAttempts,
      schedule: u._count.scheduleItems,
    },
    createdAt: u.createdAt.toISOString(),
    updatedAt: u.updatedAt.toISOString(),
  }));

  return NextResponse.json({
    users,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
}
