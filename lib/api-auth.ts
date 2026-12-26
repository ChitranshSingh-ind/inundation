import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

/**
 * Checks Auth.js v5 server session against the database (including tokenVersion & suspension)
 * and returns verified userId or 401/403 JSON.
 */
export async function requireApiSession(): Promise<
  | { userId: string; errorResponse?: never }
  | { userId?: never; errorResponse: NextResponse }
> {
  const session = await auth();
  if (!session?.user?.id) {
    return {
      errorResponse: NextResponse.json(
        { error: "Authentication required. Please sign in." },
        { status: 401 }
      ),
    };
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, suspendedAt: true, tokenVersion: true },
  });

  if (!user) {
    return {
      errorResponse: NextResponse.json(
        { error: "Session is no longer valid. Please sign in again." },
        { status: 401 }
      ),
    };
  }

  const sessionTokenVersion =
    typeof session.user.tokenVersion === "number" ? session.user.tokenVersion : 0;
  if (sessionTokenVersion !== user.tokenVersion) {
    return {
      errorResponse: NextResponse.json(
        { error: "Your session has expired. Please sign in again." },
        { status: 401 }
      ),
    };
  }

  if (user.suspendedAt) {
    return {
      errorResponse: NextResponse.json(
        { error: "This account has been suspended." },
        { status: 403 }
      ),
    };
  }

  return { userId: user.id };
}
