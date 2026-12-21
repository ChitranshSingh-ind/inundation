import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  createSessionToken,
  getAppOrigin,
  isGoogleOAuthConfigured,
  isSecureRequest,
  OAUTH_STATE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";

interface GoogleTokenResponse {
  access_token?: string;
}

interface GoogleUserInfo {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
}

export async function GET(request: Request) {
  const origin = getAppOrigin(request);

  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(
      new URL("/signin?error=oauth_unconfigured", origin)
    );
  }

  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  if (oauthError || !code || !state) {
    return NextResponse.redirect(new URL("/signin?error=oauth_denied", origin));
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get(OAUTH_STATE_COOKIE_NAME)?.value;

  if (!expectedState) {
    return NextResponse.redirect(new URL("/signin?error=invalid_state", origin));
  }

  const providedBuf = Buffer.from(state, "utf8");
  const expectedBuf = Buffer.from(expectedState, "utf8");
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return NextResponse.redirect(new URL("/signin?error=invalid_state", origin));
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.AUTH_GOOGLE_ID!.trim(),
        client_secret: process.env.AUTH_GOOGLE_SECRET!.trim(),
        redirect_uri: `${origin}/api/auth/callback/google`,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(
        new URL("/signin?error=token_exchange_failed", origin)
      );
    }

    const tokenData = (await tokenRes.json()) as GoogleTokenResponse;
    if (!tokenData.access_token) {
      return NextResponse.redirect(
        new URL("/signin?error=token_exchange_failed", origin)
      );
    }

    const userRes = await fetch(
      "https://openidconnect.googleapis.com/v1/userinfo",
      {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      }
    );

    if (!userRes.ok) {
      return NextResponse.redirect(
        new URL("/signin?error=userinfo_failed", origin)
      );
    }

    const profile = (await userRes.json()) as GoogleUserInfo;
    if (!profile.sub || !profile.email || profile.email_verified === false) {
      return NextResponse.redirect(
        new URL("/signin?error=unverified_email", origin)
      );
    }

    const sessionToken = createSessionToken({
      userId: profile.sub,
      email: profile.email,
      name: profile.name?.trim() || profile.email.split("@")[0],
    });

    if (!sessionToken) {
      return NextResponse.redirect(
        new URL("/signin?error=oauth_unconfigured", origin)
      );
    }

    const response = NextResponse.redirect(new URL("/scan", origin));
    response.cookies.delete(OAUTH_STATE_COOKIE_NAME);
    response.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      secure: isSecureRequest(request),
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch {
    return NextResponse.redirect(new URL("/signin?error=oauth_failed", origin));
  }
}
