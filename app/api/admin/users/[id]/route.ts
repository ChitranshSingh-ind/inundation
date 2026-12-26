import { NextResponse } from "next/server";
import { recordAdminAudit } from "@/lib/admin-audit";
import { requireAdminApi } from "@/lib/admin-auth";
import { AdminUserPatchSchema } from "@/lib/admin-schemas";
import { hashPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  const authResult = await requireAdminApi();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.admin.id, "/api/admin/users/[id]", 60, 60_000);
  if (rateLimited) return rateLimited;

  const { id } = await context.params;

  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      role: true,
      suspendedAt: true,
      passwordHash: true,
      createdAt: true,
      updatedAt: true,
      accounts: { select: { provider: true, createdAt: true } },
      _count: {
        select: {
          scanAnalyses: true,
          practiceTests: true,
          gradedAttempts: true,
          scheduleItems: true,
        },
      },
      scanAnalyses: {
        take: 10,
        orderBy: { createdAt: "desc" },
        select: { id: true, subject: true, topics: true, createdAt: true },
      },
      practiceTests: {
        take: 10,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          subject: true,
          difficulty: true,
          totalMarks: true,
          createdAt: true,
        },
      },
      gradedAttempts: {
        take: 10,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          paperTitle: true,
          score: true,
          total: true,
          createdAt: true,
        },
      },
      scheduleItems: {
        take: 15,
        orderBy: { startTime: "asc" },
        select: {
          id: true,
          title: true,
          category: true,
          startTime: true,
          endTime: true,
          priority: true,
        },
      },
    },
  });

  if (!user) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified?.toISOString() ?? null,
      role: user.role,
      suspendedAt: user.suspendedAt?.toISOString() ?? null,
      hasPassword: Boolean(user.passwordHash),
      providers: user.accounts.map((a) => ({
        provider: a.provider,
        linkedAt: a.createdAt.toISOString(),
      })),
      counts: {
        scans: user._count.scanAnalyses,
        tests: user._count.practiceTests,
        grades: user._count.gradedAttempts,
        schedule: user._count.scheduleItems,
      },
      scanAnalyses: user.scanAnalyses.map((s) => ({
        id: s.id,
        subject: s.subject,
        topicCount: Array.isArray(s.topics) ? s.topics.length : 0,
        createdAt: s.createdAt.toISOString(),
      })),
      practiceTests: user.practiceTests.map((t) => ({
        ...t,
        createdAt: t.createdAt.toISOString(),
      })),
      gradedAttempts: user.gradedAttempts.map((g) => ({
        ...g,
        createdAt: g.createdAt.toISOString(),
      })),
      scheduleItems: user.scheduleItems,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    },
    isSelf: user.id === authResult.admin.id,
  });
}

export async function PATCH(request: Request, context: RouteContext) {
  const authResult = await requireAdminApi();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.admin.id, "/api/admin/users/mutate", 30, 60_000);
  if (rateLimited) return rateLimited;

  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = AdminUserPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid update payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const target = await prisma.user.findUnique({
    where: { id },
    select: { id: true, email: true, role: true, suspendedAt: true },
  });

  if (!target) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  const isSelf = target.id === authResult.admin.id;
  const payload = parsed.data;

  if (payload.action === "suspend") {
    if (isSelf) {
      return NextResponse.json(
        { error: "You cannot suspend your own admin account." },
        { status: 400 }
      );
    }
    if (target.role === "ADMIN" && !target.suspendedAt) {
      const activeAdmins = await prisma.user.count({
        where: { role: "ADMIN", suspendedAt: null },
      });
      if (activeAdmins <= 1) {
        return NextResponse.json(
          { error: "Cannot suspend the last active admin account." },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { suspendedAt: new Date() },
      select: { id: true, role: true, suspendedAt: true },
    });

    await recordAdminAudit({
      actor: authResult.admin,
      action: "USER_SUSPENDED",
      targetType: "USER",
      targetId: target.id,
      metadata: {
        targetEmail: target.email,
        reason: payload.reason || undefined,
      },
    });

    return NextResponse.json({
      user: {
        id: updated.id,
        role: updated.role,
        suspendedAt: updated.suspendedAt?.toISOString() ?? null,
      },
    });
  }

  if (payload.action === "unsuspend") {
    const updated = await prisma.user.update({
      where: { id },
      data: { suspendedAt: null },
      select: { id: true, role: true, suspendedAt: true },
    });

    await recordAdminAudit({
      actor: authResult.admin,
      action: "USER_UNSUSPENDED",
      targetType: "USER",
      targetId: target.id,
      metadata: { targetEmail: target.email },
    });

    return NextResponse.json({
      user: {
        id: updated.id,
        role: updated.role,
        suspendedAt: updated.suspendedAt?.toISOString() ?? null,
      },
    });
  }

  if (payload.action === "setRole") {
    if (isSelf && payload.role !== "ADMIN") {
      return NextResponse.json(
        { error: "You cannot remove ADMIN role from your own account." },
        { status: 400 }
      );
    }
    if (target.role === "ADMIN" && payload.role === "USER" && !target.suspendedAt) {
      const activeAdmins = await prisma.user.count({
        where: { role: "ADMIN", suspendedAt: null },
      });
      if (activeAdmins <= 1) {
        return NextResponse.json(
          { error: "Cannot demote the last active admin account." },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { role: payload.role },
      select: { id: true, role: true, suspendedAt: true },
    });

    await recordAdminAudit({
      actor: authResult.admin,
      action: "USER_ROLE_CHANGED",
      targetType: "USER",
      targetId: target.id,
      metadata: {
        targetEmail: target.email,
        previousRole: target.role,
        newRole: payload.role,
      },
    });

    return NextResponse.json({
      user: {
        id: updated.id,
        role: updated.role,
        suspendedAt: updated.suspendedAt?.toISOString() ?? null,
      },
    });
  }

  // action === "resetPassword"
  const newHash = hashPassword(payload.newPassword);
  await prisma.user.update({
    where: { id },
    data: { passwordHash: newHash },
    select: { id: true },
  });

  await recordAdminAudit({
    actor: authResult.admin,
    action: "USER_PASSWORD_RESET",
    targetType: "USER",
    targetId: target.id,
    metadata: { targetEmail: target.email },
  });

  return NextResponse.json({ ok: true, hasPassword: true });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const authResult = await requireAdminApi();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.admin.id, "/api/admin/users/delete", 20, 60_000);
  if (rateLimited) return rateLimited;

  const { id } = await context.params;

  const target = await prisma.user.findUnique({
    where: { id },
    select: { id: true, email: true, role: true, suspendedAt: true },
  });

  if (!target) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  if (target.id === authResult.admin.id) {
    return NextResponse.json(
      { error: "You cannot delete your own admin account." },
      { status: 400 }
    );
  }

  if (target.role === "ADMIN" && !target.suspendedAt) {
    const activeAdmins = await prisma.user.count({
      where: { role: "ADMIN", suspendedAt: null },
    });
    if (activeAdmins <= 1) {
      return NextResponse.json(
        { error: "Cannot delete the last active admin account." },
        { status: 400 }
      );
    }
  }

  await prisma.user.delete({ where: { id: target.id } });

  await recordAdminAudit({
    actor: authResult.admin,
    action: "USER_DELETED",
    targetType: "USER",
    targetId: target.id,
    metadata: { targetEmail: target.email, previousRole: target.role },
  });

  return NextResponse.json({ ok: true, deletedId: target.id });
}
