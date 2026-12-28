import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { recordAdminAudit } from "@/lib/admin-audit";
import { requireAdminApi } from "@/lib/admin-auth";
import { AdminIdParamSchema, AdminUserPatchSchema } from "@/lib/admin-schemas";
import { hashPasswordAsync } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { parseStoredScanPayload } from "@/lib/study-types";

interface RouteContext {
  params: Promise<{ id: string }>;
}

class AdminGuardError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

function handlePrismaError(err: unknown) {
  if (err instanceof AdminGuardError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2025") {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }
    if (err.code === "P2034") {
      return NextResponse.json(
        { error: "Concurrent admin update detected. Please retry." },
        { status: 409 }
      );
    }
  }
  console.error("[admin/users/[id]]", err);
  return NextResponse.json({ error: "Internal server error." }, { status: 500 });
}

export async function GET(_request: Request, context: RouteContext) {
  const authResult = await requireAdminApi();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.admin.id, "/api/admin/users/[id]", 60, 60_000);
  if (rateLimited) return rateLimited;

  const rawParams = await context.params;
  const parsedId = AdminIdParamSchema.safeParse(rawParams.id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Invalid user ID." }, { status: 400 });
  }
  const id = parsedId.data;

  try {
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        role: true,
        quotaExempt: true,
        lastSignInAt: true,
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
          take: 15,
          orderBy: { createdAt: "desc" },
          select: { id: true, subject: true, topics: true, createdAt: true },
        },
        practiceTests: {
          take: 15,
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
          take: 15,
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
          take: 25,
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
        lastSignInAt: user.lastSignInAt?.toISOString() ?? null,
        role: user.role,
        quotaExempt: user.quotaExempt,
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
          topicCount: parseStoredScanPayload(s.topics, s.subject).topics.length,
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
  } catch (err) {
    return handlePrismaError(err);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  const authResult = await requireAdminApi();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.admin.id, "/api/admin/users/mutate", 30, 60_000);
  if (rateLimited) return rateLimited;

  const rawParams = await context.params;
  const parsedId = AdminIdParamSchema.safeParse(rawParams.id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Invalid user ID." }, { status: 400 });
  }
  const id = parsedId.data;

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

  const payload = parsed.data;
  const isSelf = id === authResult.admin.id;

  try {
    if (payload.action === "resetPassword") {
      if (isSelf) {
        return NextResponse.json(
          { error: "Use Admin Settings to rotate your own password (requires current password)." },
          { status: 400 }
        );
      }

      const newHash = await hashPasswordAsync(payload.newPassword);
      await prisma.$transaction(async (tx) => {
        const target = await tx.user.findUnique({
          where: { id },
          select: { id: true, email: true },
        });
        if (!target) throw new AdminGuardError(404, "User not found.");

        await tx.user.update({
          where: { id },
          data: {
            passwordHash: newHash,
            tokenVersion: { increment: 1 },
          },
          select: { id: true },
        });

        await recordAdminAudit({
          actor: authResult.admin,
          action: "USER_PASSWORD_RESET",
          targetType: "USER",
          targetId: target.id,
          metadata: { targetEmail: target.email, sessionsRevoked: true },
          tx,
        });
      });

      return NextResponse.json({ ok: true, hasPassword: true });
    }

    if (payload.action === "setQuotaExempt") {
      const updated = await prisma.$transaction(async (tx) => {
        const target = await tx.user.findUnique({
          where: { id },
          select: { id: true, email: true, quotaExempt: true },
        });
        if (!target) throw new AdminGuardError(404, "User not found.");

        const row = await tx.user.update({
          where: { id },
          data: { quotaExempt: payload.quotaExempt },
          select: { id: true, role: true, quotaExempt: true, suspendedAt: true },
        });

        await recordAdminAudit({
          actor: authResult.admin,
          action: "USER_QUOTA_EXEMPT_CHANGED",
          targetType: "USER",
          targetId: target.id,
          metadata: {
            targetEmail: target.email,
            previousQuotaExempt: target.quotaExempt,
            newQuotaExempt: payload.quotaExempt,
          },
          tx,
        });

        return row;
      });

      return NextResponse.json({
        user: {
          id: updated.id,
          role: updated.role,
          quotaExempt: updated.quotaExempt,
          suspendedAt: updated.suspendedAt?.toISOString() ?? null,
        },
      });
    }

    if (payload.action === "revokeSessions") {
      await prisma.$transaction(async (tx) => {
        const target = await tx.user.findUnique({
          where: { id },
          select: { id: true, email: true },
        });
        if (!target) throw new AdminGuardError(404, "User not found.");

        await tx.user.update({
          where: { id },
          data: { tokenVersion: { increment: 1 } },
          select: { id: true },
        });

        await recordAdminAudit({
          actor: authResult.admin,
          action: "USER_SESSIONS_REVOKED",
          targetType: "USER",
          targetId: target.id,
          metadata: { targetEmail: target.email },
          tx,
        });
      });

      return NextResponse.json({ ok: true });
    }

    if (payload.action === "unsuspend") {
      const updated = await prisma.$transaction(async (tx) => {
        const target = await tx.user.findUnique({
          where: { id },
          select: { id: true, email: true },
        });
        if (!target) throw new AdminGuardError(404, "User not found.");

        const row = await tx.user.update({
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
          tx,
        });

        return row;
      });

      return NextResponse.json({
        user: {
          id: updated.id,
          role: updated.role,
          suspendedAt: updated.suspendedAt?.toISOString() ?? null,
        },
      });
    }

    // Serializable transaction eliminates TOCTOU race conditions on last-active-admin guards.
    const updated = await prisma.$transaction(
      async (tx) => {
        const target = await tx.user.findUnique({
          where: { id },
          select: { id: true, email: true, role: true, suspendedAt: true },
        });
        if (!target) throw new AdminGuardError(404, "User not found.");

        if (payload.action === "suspend") {
          if (isSelf) {
            throw new AdminGuardError(400, "You cannot suspend your own admin account.");
          }
          if (target.role === "ADMIN" && !target.suspendedAt) {
            const activeAdmins = await tx.user.count({
              where: { role: "ADMIN", suspendedAt: null },
            });
            if (activeAdmins <= 1) {
              throw new AdminGuardError(400, "Cannot suspend the last active admin account.");
            }
          }

          const row = await tx.user.update({
            where: { id },
            data: {
              suspendedAt: new Date(),
              tokenVersion: { increment: 1 },
            },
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
            tx,
          });

          return row;
        }

        // payload.action === "setRole"
        if (isSelf && payload.role !== "ADMIN") {
          throw new AdminGuardError(400, "You cannot remove ADMIN role from your own account.");
        }
        if (target.role === "ADMIN" && payload.role === "USER" && !target.suspendedAt) {
          const activeAdmins = await tx.user.count({
            where: { role: "ADMIN", suspendedAt: null },
          });
          if (activeAdmins <= 1) {
            throw new AdminGuardError(400, "Cannot demote the last active admin account.");
          }
        }

        const row = await tx.user.update({
          where: { id },
          data: {
            role: payload.role,
            tokenVersion: { increment: 1 },
          },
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
          tx,
        });

        return row;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    return NextResponse.json({
      user: {
        id: updated.id,
        role: updated.role,
        suspendedAt: updated.suspendedAt?.toISOString() ?? null,
      },
    });
  } catch (err) {
    return handlePrismaError(err);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const authResult = await requireAdminApi();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.admin.id, "/api/admin/users/delete", 20, 60_000);
  if (rateLimited) return rateLimited;

  const rawParams = await context.params;
  const parsedId = AdminIdParamSchema.safeParse(rawParams.id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Invalid user ID." }, { status: 400 });
  }
  const id = parsedId.data;

  if (id === authResult.admin.id) {
    return NextResponse.json(
      { error: "You cannot delete your own admin account." },
      { status: 400 }
    );
  }

  try {
    await prisma.$transaction(
      async (tx) => {
        const target = await tx.user.findUnique({
          where: { id },
          select: { id: true, email: true, role: true, suspendedAt: true },
        });
        if (!target) throw new AdminGuardError(404, "User not found.");

        if (target.role === "ADMIN" && !target.suspendedAt) {
          const activeAdmins = await tx.user.count({
            where: { role: "ADMIN", suspendedAt: null },
          });
          if (activeAdmins <= 1) {
            throw new AdminGuardError(400, "Cannot delete the last active admin account.");
          }
        }

        await tx.user.delete({ where: { id: target.id } });

        await recordAdminAudit({
          actor: authResult.admin,
          action: "USER_DELETED",
          targetType: "USER",
          targetId: target.id,
          metadata: { targetEmail: target.email, previousRole: target.role },
          tx,
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    return NextResponse.json({ ok: true, deletedId: id });
  } catch (err) {
    return handlePrismaError(err);
  }
}
