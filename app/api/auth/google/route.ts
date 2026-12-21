import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  getAppOrigin,
  isGoogleOAuthConfigured,
  isSecureRequest,
  OAUTH_STATE_COOKIE_NAME,
} from "@/lib/auth";

export async function GET(request: Request) {
  const origin = getAppOrigin(request);

  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(
      new URL("/signin?error=oauth_unconfigured", origin)
    );
  }

  const state = crypto.randomBytes(24).toString("base64url");
  const redirectUri = `${origin}/api/auth/callback/google`;

  const params = new URLSearchParams({
    client_id: process.env.AUTH_GOOGLE_ID!.trim(),
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });

  const response = NextResponse.redirect(
    `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
  );

  response.cookies.set(OAUTH_STATE_COOKIE_NAME, state, {
    httpOnly: true,
    secure: isSecureRequest(request),
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });

  return response;
}
