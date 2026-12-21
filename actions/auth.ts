"use server";

import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { signIn, signOut } from "@/auth";

export async function signInWithGoogleAction() {
  await signIn("google", { redirectTo: "/scan" });
}

export async function signInWithCredentialsAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  try {
    await signIn("credentials", {
      email,
      password,
      redirectTo: "/scan",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      redirect("/signin?error=CredentialsSignin");
    }
    throw error;
  }
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}
