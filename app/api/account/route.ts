import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getDailyQuotaStatus } from "@/lib/daily-quota";
import { requireApiSession } from "@/lib/api-auth";
import { hashPasswordAsync, verifyPasswordAsync } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  getOrCreateStudentProfile,
  resetStudentMemory,
  updateStudentProfileFields,
} from "@/lib/student-memory";

function clearSessionCookies(res: NextResponse) {
  for (const name of ["authjs.session-token", "__Secure-authjs.session-token"]) {
    res.cookies.delete({ name, path: "/" });
  }
  return res;
}

const AccountPatchSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("updateProfile"),
    name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
  }),
  z.object({
    action: z.literal("saveStudyProfile"),
    gradeLevel: z.string().trim().max(60).optional().default(""),
    curriculum: z.string().trim().max(60).optional().default(""),
    targetExam: z.string().trim().max(120).optional().default(""),
    studyGoal: z.string().trim().max(500).optional().default(""),
  }),
  z.object({
    action: z.literal("resetMemory"),
  }),
  z.object({
    action: z.literal("changePassword"),
    currentPassword: z.string().min(1, "Current password is required.").max(128).optional(),
    newPassword: z.string().min(10, "Password must be at least 10 characters.").max(128),
  }),
  z.object({
    action: z.literal("revokeSessions"),
  }),
]);

const AccountDeleteSchema = z.object({
  confirmEmail: z.string().trim().email().toLowerCase(),
  password: z.string().max(128).optional(),
});

export async function GET() {
  const authResult = await requireApiSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  const [user, studentProfile, quota] = await Promise.all([
    prisma.user.findUnique({
      where: { id: authResult.userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        quotaExempt: true,
        passwordHash: true,
        emailVerified: true,
        lastSignInAt: true,
        createdAt: true,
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
    getOrCreateStudentProfile(authResult.userId).catch(() => null),
    getDailyQuotaStatus(authResult.userId).catch(() => null),
  ]);

  if (!user) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  return NextResponse.json({
    account: {
      id: user.id,
      name: user.name ?? "",
      email: user.email,
      role: user.role,
      quotaExempt: user.quotaExempt,
      hasPassword: Boolean(user.passwordHash),
      providers: [...new Set(user.accounts.map((a) => a.provider))],
      emailVerified: user.emailVerified?.toISOString() ?? null,
      lastSignInAt: user.lastSignInAt?.toISOString() ?? null,
      createdAt: user.createdAt.toISOString(),
      counts: {
        scans: user._count.scanAnalyses,
        tests: user._count.practiceTests,
        grades: user._count.gradedAttempts,
        schedule: user._count.scheduleItems,
      },
    },
    studentProfile,
    quota,
  });
}

export async function PATCH(request: Request) {
  const authResult = await requireApiSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.userId, "/api/account", 20, 60_000);
  if (rateLimited) return rateLimited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = AccountPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid account update payload." },
      { status: 400 }
    );
  }

  const payload = parsed.data;

  if (payload.action === "updateProfile") {
    const updated = await prisma.user.update({
      where: { id: authResult.userId },
      data: { name: payload.name },
      select: { name: true },
    });
    return NextResponse.json({ ok: true, name: updated.name });
  }

  if (payload.action === "saveStudyProfile") {
    const studentProfile = await updateStudentProfileFields(authResult.userId, {
      gradeLevel: payload.gradeLevel,
      curriculum: payload.curriculum,
      targetExam: payload.targetExam,
      studyGoal: payload.studyGoal,
    });
    return NextResponse.json({ ok: true, studentProfile });
  }

  if (payload.action === "resetMemory") {
    const studentProfile = await resetStudentMemory(authResult.userId);
    return NextResponse.json({ ok: true, studentProfile });
  }

  if (payload.action === "revokeSessions") {
    await prisma.user.update({
      where: { id: authResult.userId },
      data: { tokenVersion: { increment: 1 } },
      select: { id: true },
    });
    return clearSessionCookies(NextResponse.json({ ok: true, requiresReauth: true }));
  }

  // Dedicated stricter rate-limit bucket for password mutations.
  const pwLimit = checkRateLimit(
    authResult.userId,
    "/api/account/password",
    5,
    10 * 60_000
  );
  if (pwLimit) return pwLimit;

  // changePassword (or set password for OAuth-only user)
  const dbUser = await prisma.user.findUnique({
    where: { id: authResult.userId },
    select: { id: true, passwordHash: true },
  });

  if (!dbUser) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  if (dbUser.passwordHash) {
    if (!payload.currentPassword) {
      return NextResponse.json(
        { error: "Current password is required to change your password." },
        { status: 400 }
      );
    }
    if (payload.currentPassword === payload.newPassword) {
      return NextResponse.json(
        { error: "New password must differ from your current password." },
        { status: 400 }
      );
    }
    const ok = await verifyPasswordAsync(payload.currentPassword, dbUser.passwordHash);
    if (!ok) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 400 }
      );
    }
  }

  const newHash = await hashPasswordAsync(payload.newPassword);
  await prisma.user.update({
    where: { id: dbUser.id },
    data: {
      passwordHash: newHash,
      tokenVersion: { increment: 1 },
    },
    select: { id: true },
  });

  return clearSessionCookies(
    NextResponse.json({ ok: true, hasPassword: true, requiresReauth: true })
  );
}

export async function DELETE(request: Request) {
  const authResult = await requireApiSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.userId, "/api/account/delete", 5, 10 * 60_000);
  if (rateLimited) return rateLimited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = AccountDeleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please confirm your exact email address to delete your account." },
      { status: 400 }
    );
  }

  try {
    await prisma.$transaction(
      async (tx) => {
        const user = await tx.user.findUnique({
          where: { id: authResult.userId },
          select: {
            id: true,
            email: true,
            role: true,
            passwordHash: true,
            lastSignInAt: true,
            suspendedAt: true,
          },
        });
        if (!user) throw new Error("NOT_FOUND");

        if (parsed.data.confirmEmail !== user.email.toLowerCase()) {
          throw new Error("EMAIL_MISMATCH");
        }

        if (user.passwordHash) {
          if (!parsed.data.password) throw new Error("PASSWORD_REQUIRED");
          const ok = await verifyPasswordAsync(parsed.data.password, user.passwordHash);
          if (!ok) throw new Error("BAD_PASSWORD");
        } else {
          // Require recent re-authentication (< 30 min) before deleting password-less OAuth accounts.
          const lastSignInMs = user.lastSignInAt?.getTime() ?? 0;
          if (!lastSignInMs || Date.now() - lastSignInMs > 30 * 60_000) {
            throw new Error("REAUTH_REQUIRED");
          }
        }

        if (user.role === "ADMIN" && !user.suspendedAt) {
          const activeAdmins = await tx.user.count({
            where: { role: "ADMIN", suspendedAt: null },
          });
          if (activeAdmins <= 1) throw new Error("LAST_ADMIN");
        }

        await tx.user.delete({ where: { id: user.id } });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    return clearSessionCookies(NextResponse.json({ ok: true }));
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2034") {
      return NextResponse.json(
        { error: "Concurrent account change detected. Please retry." },
        { status: 409 }
      );
    }
    if (err instanceof Error) {
      if (err.message === "NOT_FOUND") {
        return NextResponse.json({ error: "Account not found." }, { status: 404 });
      }
      if (err.message === "EMAIL_MISMATCH") {
        return NextResponse.json(
          { error: "Confirmation email does not match your account." },
          { status: 400 }
        );
      }
      if (err.message === "PASSWORD_REQUIRED" || err.message === "BAD_PASSWORD") {
        return NextResponse.json(
          { error: "Enter your current password to confirm account deletion." },
          { status: 400 }
        );
      }
      if (err.message === "LAST_ADMIN") {
        return NextResponse.json(
          { error: "Cannot delete the last active admin account." },
          { status: 400 }
        );
      }
      if (err.message === "REAUTH_REQUIRED") {
        return NextResponse.json(
          { error: "For security, please sign out and sign back in before deleting your account." },
          { status: 403 }
        );
      }
    }
    console.error("[account:DELETE]", err);
    return NextResponse.json(
      { error: "Could not delete account right now. Please try again." },
      { status: 500 }
    );
  }
}
