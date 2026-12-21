import { NextResponse } from "next/server";
import { auth } from "@/auth";

/**
 * Checks Auth.js v5 server session and returns verified userId or 401 JSON.
 */
export async function requireApiSession(): Promise<
  | { userId: string; errorResponse?: never }
  | { userId?: never; errorResponse: NextResponse }
> {
  const session = await auth();
  if (!session?.user?.id) {
    return {
      errorResponse: NextResponse.json(
        { error: "Authentication required. Please sign in with Google." },
        { status: 401 }
      ),
    };
  }

  return { userId: session.user.id };
}
