import { NextResponse } from "next/server";
import { AUTH_CONFIG } from "@/lib/auth/config";
import { verifySessionTokenEdge } from "@/lib/auth/edgeVerify";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";

const PROTECTED_PREFIXES = ["/admin", "/dashboard"];
const AUTH_PAGES = ["/login", "/register", "/forgot-password", "/reset-password"];

export async function middleware(request) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(AUTH_CONFIG.sessionCookieName)?.value;

  const isProtected = PROTECTED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );
  const isAuthPage = AUTH_PAGES.some((page) => pathname.startsWith(page));

  if (!isProtected && !isAuthPage) {
    return NextResponse.next();
  }

  const verified = token
    ? await verifySessionTokenEdge(token)
    : { valid: false, reason: "missing" };

  if (isProtected) {
    if (!verified.valid) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set(
        "reason",
        verified.reason === "expired" ? "session_expired" : "unauthenticated"
      );
      loginUrl.searchParams.set("next", `${pathname}${search}`);

      const response = NextResponse.redirect(loginUrl);
      if (token) {
        response.cookies.set(AUTH_CONFIG.sessionCookieName, "", {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          maxAge: 0,
        });
      }
      return response;
    }

    const { role, permissions } = verified.payload;
    if (!canAccessPath(pathname, role, permissions)) {
      const target = getDefaultRouteForRole(role);
      const redirectUrl = new URL(target, request.url);
      redirectUrl.searchParams.set("denied", "1");
      return NextResponse.redirect(redirectUrl);
    }

    return NextResponse.next();
  }

  // Redirect already-authenticated users away from /login to their role dashboard.
  if (isAuthPage && verified.valid) {
    const target = getDefaultRouteForRole(verified.payload.role);
    return NextResponse.redirect(new URL(target, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/dashboard/:path*",
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
  ],
};
