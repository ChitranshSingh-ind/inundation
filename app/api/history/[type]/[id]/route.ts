import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSession } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";

const TypeSchema = z.enum(["scan", "test", "grade", "prediction"]);
const IdSchema = z.string().trim().min(1).max(64);

interface RouteContext {
  params: Promise<{ type: string; id: string }>;
}

/** Strictly user-scoped delete so students can manage only their own study records. */
export async function DELETE(_request: Request, context: RouteContext) {
  const authResult = await requireApiSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.userId, "/api/history/delete", 30, 60_000);
  if (rateLimited) return rateLimited;

  const rawParams = await context.params;
  const parsedType = TypeSchema.safeParse(rawParams.type);
  const parsedId = IdSchema.safeParse(rawParams.id);
  if (!parsedType.success || !parsedId.success) {
    return NextResponse.json({ error: "Invalid record type or ID." }, { status: 400 });
  }

  const type = parsedType.data;
  const id = parsedId.data;

  try {
    if (type === "scan") {
      const deleted = await prisma.scanAnalysis.deleteMany({
        where: { id, userId: authResult.userId },
      });
      if (deleted.count === 0) {
        return NextResponse.json({ error: "Scan not found." }, { status: 404 });
      }
      return NextResponse.json({ ok: true, deletedId: id });
    }

    if (type === "test") {
      const deleted = await prisma.practiceTest.deleteMany({
        where: { id, userId: authResult.userId },
      });
      if (deleted.count === 0) {
        return NextResponse.json({ error: "Practice test not found." }, { status: 404 });
      }
      return NextResponse.json({ ok: true, deletedId: id });
    }

    if (type === "prediction") {
      const deleted = await prisma.testPrediction.deleteMany({
        where: { id, userId: authResult.userId },
      });
      if (deleted.count === 0) {
        return NextResponse.json({ error: "Prediction not found." }, { status: 404 });
      }
      return NextResponse.json({ ok: true, deletedId: id });
    }

    const deleted = await prisma.gradedAttempt.deleteMany({
      where: { id, userId: authResult.userId },
    });
    if (deleted.count === 0) {
      return NextResponse.json({ error: "Graded attempt not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, deletedId: id });
  } catch (err) {
    console.error("[history:DELETE]", err);
    return NextResponse.json(
      { error: "Could not delete record right now." },
      { status: 500 }
    );
  }
}
