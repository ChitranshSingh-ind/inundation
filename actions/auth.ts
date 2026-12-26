"use server";

import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { signIn, signOut } from "@/auth";
import { isSafeRelativePath } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

export async function signInWithGoogleAction() {
  await signIn("google", { redirectTo: "/scan" });
}

export async function signInWithCredentialsAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const rawCallback = formData.get("callbackUrl");
  const safeCallback = isSafeRelativePath(rawCallback) ? rawCallback.trim() : null;

  let resultUrl: string | undefined;
  try {
    const res = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });
    resultUrl = typeof res === "string" ? res : undefined;
  } catch (error) {
    if (error instanceof AuthError) {
      redirect("/signin?error=CredentialsSignin");
    }
    throw error;
  }

  if (resultUrl && /[?&]error=/.test(resultUrl)) {
    redirect("/signin?error=CredentialsSignin");
  }

  // Only inspect role after credentials sign-in succeeds (never leaks admin emails on failure).
  const user = await prisma.user.findUnique({
    where: { email },
    select: { role: true, suspendedAt: true },
  });

  if (user?.suspendedAt) {
    redirect("/signin?error=AccessDenied");
  }

  if (user?.role === "ADMIN") {
    redirect(safeCallback ?? "/admin");
  }

  redirect("/scan");
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}
