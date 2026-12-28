import type { Prisma, PrismaClient } from "@prisma/client";
import type { VerifiedAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

export const ADMIN_AUDIT_ACTIONS = [
  "USER_SUSPENDED",
  "USER_UNSUSPENDED",
  "USER_ROLE_CHANGED",
  "USER_QUOTA_EXEMPT_CHANGED",
  "USER_PASSWORD_RESET",
  "USER_SESSIONS_REVOKED",
  "USER_DELETED",
  "CONTENT_DELETED",
  "ADMIN_PASSWORD_CHANGED",
  "ADMIN_PROFILE_UPDATED",
  "TICKET_UPDATED",
  "TICKET_DELETED",
] as const;

export type AdminAuditAction = (typeof ADMIN_AUDIT_ACTIONS)[number];

export type AdminAuditTargetType =
  | "USER"
  | "SCAN"
  | "TEST"
  | "GRADE"
  | "SCHEDULE"
  | "TICKET"
  | "ADMIN_SETTINGS";

interface RecordAdminAuditInput {
  actor: VerifiedAdmin;
  action: AdminAuditAction;
  targetType: AdminAuditTargetType;
  targetId?: string | null;
  metadata?: Prisma.InputJsonValue;
  tx?: Prisma.TransactionClient | PrismaClient;
}

/** Writes an immutable admin audit log entry (supports running inside a Prisma transaction). */
export async function recordAdminAudit({
  actor,
  action,
  targetType,
  targetId = null,
  metadata,
  tx = prisma,
}: RecordAdminAuditInput) {
  await tx.adminAuditLog.create({
    data: {
      actorId: actor.id,
      actorEmail: actor.email,
      action,
      targetType,
      targetId,
      metadata: metadata ?? undefined,
    },
  });
}
