"use server";

import { signIn, signOut } from "@/auth";

export async function signInWithGoogleAction() {
  await signIn("google", { redirectTo: "/scan" });
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}
