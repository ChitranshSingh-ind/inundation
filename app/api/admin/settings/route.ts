import { NextResponse } from "next/server";
import { recordAdminAudit } from "@/lib/admin-audit";
import { requireAdminApi } from "@/lib/admin-auth";
import { AdminSettingsPatchSchema } from "@/lib/admin-schemas";
import { hashPasswordAsync, verifyPasswordAsync } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";

export async function PATCH(request: Request) {
  const authResult = await requireAdminApi();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.admin.id, "/api/admin/settings", 15, 60_000);
  if (rateLimited) return rateLimited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = AdminSettingsPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid settings payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const payload = parsed.data;

  if (payload.action === "updateProfile") {
    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.user.update({
        where: { id: authResult.admin.id },
        data: { name: payload.name },
        select: { id: true, name: true, email: true },
      });

      await recordAdminAudit({
        actor: authResult.admin,
        action: "ADMIN_PROFILE_UPDATED",
        targetType: "ADMIN_SETTINGS",
        targetId: row.id,
        metadata: { name: row.name },
        tx,
      });

      return row;
    });

    return NextResponse.json({ ok: true, name: updated.name });
  }

  // action === "changePassword"
  if (payload.currentPassword === payload.newPassword) {
    return NextResponse.json(
      { error: "New password must differ from your current password." },
      { status: 400 }
    );
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: authResult.admin.id },
    select: { id: true, passwordHash: true },
  });

  if (!dbUser?.passwordHash) {
    return NextResponse.json(
      { error: "No password is set for this admin account." },
      { status: 400 }
    );
  }

  const valid = await verifyPasswordAsync(payload.currentPassword, dbUser.passwordHash);
  if (!valid) {
    return NextResponse.json(
      { error: "Current password is incorrect." },
      { status: 400 }
    );
  }

  const newHash = await hashPasswordAsync(payload.newPassword);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: dbUser.id },
      data: {
        passwordHash: newHash,
        tokenVersion: { increment: 1 },
      },
      select: { id: true },
    });

    await recordAdminAudit({
      actor: authResult.admin,
      action: "ADMIN_PASSWORD_CHANGED",
      targetType: "ADMIN_SETTINGS",
      targetId: dbUser.id,
      metadata: { sessionsRevoked: true },
      tx,
    });
  });

  return NextResponse.json({ ok: true, requiresReauth: true });
}
