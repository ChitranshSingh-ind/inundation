import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const AUTHJS_COOKIES = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
];

export function proxy(request: NextRequest) {
  const hasSessionCookie = AUTHJS_COOKIES.some((name) =>
    Boolean(request.cookies.get(name)?.value)
  );

  if (!hasSessionCookie) {
    const target = `${request.nextUrl.pathname}${request.nextUrl.search}`;
    const signInUrl = new URL("/signin", request.url);
    signInUrl.searchParams.set("callbackUrl", target);
    return NextResponse.redirect(signInUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/scan/:path*",
    "/tests/:path*",
    "/grade/:path*",
    "/schedule/:path*",
    "/predict/:path*",
    "/progress/:path*",
    "/settings/:path*",
  ],
};
