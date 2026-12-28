import crypto from "crypto";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import type { UserRole } from "@prisma/client";
import { z } from "zod";
import {
  consumeDummyPasswordCheck,
  verifyPasswordAsync,
} from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, getClientIp } from "@/lib/rate-limit";

const CredentialsSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1).max(128),
});

function timingSafeMatch(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a, "utf8").digest();
  const hashB = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  trustHost: process.env.AUTH_TRUST_HOST !== "false",
  session: {
    strategy: "jwt",
  },
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID ?? process.env.GOOGLE_CLIENT_ID,
      clientSecret:
        process.env.AUTH_GOOGLE_SECRET ?? process.env.GOOGLE_CLIENT_SECRET,
    }),
    Credentials({
      name: "Email & Password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(rawCredentials, request) {
        const parsed = CredentialsSchema.safeParse(rawCredentials);
        if (!parsed.success) return null;

        const ip = request ? getClientIp(request.headers) : "unknown";
        // Composite IP+email limit prevents locking out a victim globally while blocking brute force.
        const ipEmailLimit = consumeRateLimit(
          `login:${ip}:${parsed.data.email}`,
          10,
          5 * 60_000
        );
        const ipLimit = consumeRateLimit(`login-ip:${ip}`, 30, 5 * 60_000);
        if (!ipEmailLimit.allowed || !ipLimit.allowed) return null;

        const envEmail = process.env.AUDITOR_EMAIL?.trim().toLowerCase();
        const envPassword = process.env.AUDITOR_PASSWORD;
        if (
          envEmail &&
          envPassword &&
          envPassword.length >= 10 &&
          timingSafeMatch(parsed.data.email, envEmail) &&
          timingSafeMatch(parsed.data.password, envPassword)
        ) {
          const existingAuditor = await prisma.user.findUnique({
            where: { email: envEmail },
            select: { id: true, name: true, role: true, tokenVersion: true, suspendedAt: true },
          });
          if (existingAuditor && !existingAuditor.suspendedAt) {
            await prisma.user
              .update({
                where: { id: existingAuditor.id },
                data: { lastSignInAt: new Date() },
                select: { id: true },
              })
              .catch(() => {});
            return {
              id: existingAuditor.id,
              email: envEmail,
              name: existingAuditor.name ?? "Security Auditor",
              role: existingAuditor.role,
              tokenVersion: existingAuditor.tokenVersion,
            };
          }
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email },
          select: {
            id: true,
            email: true,
            name: true,
            passwordHash: true,
            role: true,
            tokenVersion: true,
            suspendedAt: true,
          },
        });

        if (!user?.passwordHash || user.suspendedAt) {
          await consumeDummyPasswordCheck(parsed.data.password);
          return null;
        }

        const ok = await verifyPasswordAsync(parsed.data.password, user.passwordHash);
        if (!ok) return null;

        await prisma.user
          .update({
            where: { id: user.id },
            data: { lastSignInAt: new Date() },
            select: { id: true },
          })
          .catch(() => {});

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role as UserRole,
          tokenVersion: user.tokenVersion,
        };
      },
    }),
  ],
  pages: {
    signIn: "/signin",
  },
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider !== "credentials" && user.email) {
        const existing = await prisma.user.findUnique({
          where: { email: user.email.toLowerCase() },
          select: { id: true, suspendedAt: true },
        });
        if (existing?.suspendedAt) {
          return "/signin?error=Suspended";
        }
        if (existing) {
          await prisma.user
            .update({
              where: { id: existing.id },
              data: { lastSignInAt: new Date() },
              select: { id: true },
            })
            .catch(() => {});
        }
      }
      return true;
    },
    async jwt({ token, user }) {
      if (user?.id) {
        token.id = user.id;
        if (typeof user.tokenVersion === "number" && user.role) {
          token.role = user.role;
          token.tokenVersion = user.tokenVersion;
        } else {
          const dbUser = await prisma.user.findUnique({
            where: { id: user.id },
            select: { role: true, tokenVersion: true },
          });
          token.role = dbUser?.role ?? "USER";
          token.tokenVersion = dbUser?.tokenVersion ?? 0;
        }
      }
      return token;
    },
    session({ session, token }) {
      if (session.user && typeof token.id === "string") {
        session.user.id = token.id;
        session.user.role = token.role === "ADMIN" ? "ADMIN" : "USER";
        session.user.tokenVersion =
          typeof token.tokenVersion === "number" ? token.tokenVersion : 0;
      }
      return session;
    },
  },
});
