import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { consumeDummyPasswordCheck, hashPasswordAsync } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, getClientIp } from "@/lib/rate-limit";

const RegisterSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
  email: z.string().trim().email("Enter a valid email address.").toLowerCase(),
  password: z
    .string()
    .min(10, "Password must be at least 10 characters.")
    .max(128, "Password must be 128 characters or fewer."),
});

export async function POST(request: Request) {
  const ip = getClientIp(request.headers);
  const ipLimit = consumeRateLimit(`register-ip:${ip}`, 10, 15 * 60_000);
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: `Too many sign-up attempts. Please wait ${ipLimit.retryAfterSec}s.` },
      { status: 429, headers: { "Retry-After": String(ipLimit.retryAfterSec) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message;
    return NextResponse.json(
      { error: firstIssue ?? "Invalid registration details." },
      { status: 400 }
    );
  }

  const { name, email, password } = parsed.data;
  const emailLimit = consumeRateLimit(`register:${email}`, 5, 15 * 60_000);
  if (!emailLimit.allowed) {
    return NextResponse.json(
      { error: `Please wait ${emailLimit.retryAfterSec}s before trying to register this email again.` },
      { status: 429, headers: { "Retry-After": String(emailLimit.retryAfterSec) } }
    );
  }

  try {
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existing) {
      await consumeDummyPasswordCheck(password);
      return NextResponse.json(
        { error: "Unable to complete registration with that email. If you already have an account, please sign in." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPasswordAsync(password);
    // Always force role USER — self-registration can never grant ADMIN.
    const created = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: "USER",
        lastSignInAt: new Date(),
      },
      select: { id: true, email: true, name: true },
    });

    return NextResponse.json({ ok: true, user: created }, { status: 201 });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return NextResponse.json(
        { error: "Unable to complete registration with that email. If you already have an account, please sign in." },
        { status: 409 }
      );
    }
    console.error("[auth/register]", err);
    return NextResponse.json(
      { error: "Could not create your account right now. Please try again." },
      { status: 500 }
    );
  }
}
