import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** Public liveness/readiness endpoint for Deployxa & uptime checks (no secrets exposed). */
export async function GET() {
  const start = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      status: "ok",
      db: true,
      latencyMs: Date.now() - start,
    });
  } catch {
    return NextResponse.json(
      {
        status: "degraded",
        db: false,
      },
      { status: 503 }
    );
  }
}
