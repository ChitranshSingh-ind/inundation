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
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/scan/:path*", "/tests/:path*", "/grade/:path*", "/schedule/:path*"],
};
