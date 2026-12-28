import { z } from "zod";
import { ADMIN_AUDIT_ACTIONS } from "@/lib/admin-audit";

export const AdminIdParamSchema = z.string().trim().min(1).max(64);

export const AdminUsersQuerySchema = z.object({
  q: z.string().trim().max(120).optional().default(""),
  role: z.enum(["ALL", "USER", "ADMIN"]).optional().default("ALL"),
  status: z.enum(["ALL", "ACTIVE", "SUSPENDED"]).optional().default("ALL"),
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

export const AdminUserPatchSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("suspend"),
    reason: z.string().trim().max(240).optional(),
  }),
  z.object({
    action: z.literal("unsuspend"),
  }),
  z.object({
    action: z.literal("setRole"),
    role: z.enum(["USER", "ADMIN"]),
  }),
  z.object({
    action: z.literal("setQuotaExempt"),
    quotaExempt: z.boolean(),
  }),
  z.object({
    action: z.literal("resetPassword"),
    newPassword: z.string().min(10).max(128),
  }),
  z.object({
    action: z.literal("revokeSessions"),
  }),
]);

export const AdminActivityQuerySchema = z.object({
  type: z.enum(["scans", "tests", "grades", "schedules"]).optional().default("scans"),
  q: z.string().trim().max(120).optional().default(""),
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

export const AdminActivityTypeParamSchema = z.enum(["scan", "test", "grade", "schedule"]);

export const AdminAuditQuerySchema = z.object({
  action: z.enum(ADMIN_AUDIT_ACTIONS).optional(),
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(25),
});

export const AdminSettingsPatchSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("updateProfile"),
    name: z.string().trim().min(1).max(80),
  }),
  z.object({
    action: z.literal("changePassword"),
    currentPassword: z.string().min(1).max(128),
    newPassword: z.string().min(10).max(128),
  }),
]);

export const AdminTicketsQuerySchema = z.object({
  status: z
    .enum(["ALL", "OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"])
    .optional()
    .default("ALL"),
  q: z.string().trim().max(120).optional().default(""),
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

export const AdminTicketPatchSchema = z.object({
  status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]).optional(),
  adminNote: z.string().trim().max(1000).optional(),
});
