import { notFound, redirect } from "next/navigation";
import { NextResponse } from "next/server";
import type { UserRole } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export interface VerifiedAdmin {
  id: string;
  email: string;
  name: string | null;
  role: UserRole;
  hasPassword: boolean;
}

export type AdminGuardResult =
  | { status: "ok"; admin: VerifiedAdmin }
  | { status: "unauthenticated" }
  | { status: "forbidden" };

/** Ensures redirect callback URLs are safe single-slash relative paths. */
export function isSafeRelativePath(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  return (
    trimmed.startsWith("/") &&
    !trimmed.startsWith("//") &&
    !trimmed.includes("\\") &&
    !/[\r\n\t]/.test(trimmed)
  );
}

/**
 * Verifies the active session against the live database record including `tokenVersion`.
 * Never relies solely on cached JWT claims so demotions, suspensions, and password rotations apply immediately.
 */
export async function checkAdminAccess(): Promise<AdminGuardResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { status: "unauthenticated" };
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      tokenVersion: true,
      passwordHash: true,
      suspendedAt: true,
    },
  });

  if (!user) {
    return { status: "unauthenticated" };
  }

  // Enforce session revocation when JWT carries tokenVersion or after version bump.
  const sessionTokenVersion =
    typeof session.user.tokenVersion === "number" ? session.user.tokenVersion : 0;
  if (sessionTokenVersion !== user.tokenVersion) {
    return { status: "unauthenticated" };
  }

  if (user.suspendedAt || user.role !== "ADMIN") {
    return { status: "forbidden" };
  }

  return {
    status: "ok",
    admin: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      hasPassword: Boolean(user.passwordHash),
    },
  };
}

/**
 * Server Component / layout guard for `/admin` pages.
 * Redirects unauthenticated visitors to `/signin`; returns 404 for non-admins.
 */
export async function requireAdminPage(): Promise<VerifiedAdmin> {
  const result = await checkAdminAccess();
  if (result.status === "unauthenticated") {
    redirect("/signin?callbackUrl=/admin");
  }
  if (result.status === "forbidden") {
    notFound();
  }
  return result.admin;
}

/**
 * Route Handler guard for `/api/admin/*`.
 * Returns 401 when unauthenticated/revoked and 403 when signed in without active ADMIN role.
 */
export async function requireAdminApi(): Promise<
  | { admin: VerifiedAdmin; errorResponse?: never }
  | { admin?: never; errorResponse: NextResponse }
> {
  const result = await checkAdminAccess();
  if (result.status === "unauthenticated") {
    return {
      errorResponse: NextResponse.json(
        { error: "Authentication required. Please sign in again." },
        { status: 401 }
      ),
    };
  }
  if (result.status === "forbidden") {
    return {
      errorResponse: NextResponse.json(
        { error: "Forbidden. Admin access required." },
        { status: 403 }
      ),
    };
  }
  return { admin: result.admin };
}
