import { NextResponse } from "next/server";
import {
  getAppOrigin,
  isSecureRequest,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";

export async function POST(request: Request) {
  const origin = getAppOrigin(request);
  const response = NextResponse.redirect(new URL("/", origin), 303);

  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: isSecureRequest(request),
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });

  return response;
}
