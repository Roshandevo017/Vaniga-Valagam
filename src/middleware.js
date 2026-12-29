import { NextResponse } from "next/server";
import { AUTH_CONFIG } from "@/lib/auth/config";
import { verifySessionTokenEdge } from "@/lib/auth/edgeVerify";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { resolveStorefrontHost } from "@/lib/shop/domain";

const PROTECTED_PREFIXES = ["/admin", "/dashboard"];
const AUTH_PAGES = ["/login", "/register", "/forgot-password", "/reset-password"];
const NON_STOREFRONT_PREFIXES = ["/api", "/_next", "/admin", "/dashboard", "/p", ...AUTH_PAGES];

export async function middleware(request) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(AUTH_CONFIG.sessionCookieName)?.value;

  const isProtected = PROTECTED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );
  const isAuthPage = AUTH_PAGES.some((page) => pathname.startsWith(page));

  if (!isProtected && !isAuthPage) {
    const isNonStorefront = NON_STOREFRONT_PREFIXES.some((prefix) =>
      pathname.startsWith(prefix)
    );
    if (isNonStorefront) {
      return NextResponse.next();
    }

    const trustProxy =
      String(process.env.TRUST_PROXY || "").trim().toLowerCase() === "true";
    const rawHost = trustProxy
      ? request.headers.get("x-forwarded-host") || request.headers.get("host")
      : request.headers.get("host");
    const resolved = resolveStorefrontHost(rawHost);

    if (resolved.type === "invalid") {
      return new NextResponse("Invalid storefront host.", { status: 400 });
    }

    if (resolved.type === "custom" && pathname === "/") {
      const target = request.nextUrl.clone();
      target.pathname = "/storefront-host";
      return NextResponse.rewrite(target);
    }

    if (resolved.type === "business" || resolved.type === "branch") {
      const targetUrl = request.nextUrl.clone();
      const basePath = `/shop/${resolved.businessSlug}`;
      targetUrl.pathname = pathname.startsWith(basePath)
        ? pathname
        : pathname === "/"
          ? basePath
          : `${basePath}${pathname}`;

      if (resolved.type === "branch") {
        targetUrl.searchParams.set("branch", resolved.branchSlug);
      }

      const requestHeaders = new Headers(request.headers);
      requestHeaders.set("x-store-host", resolved.host);
      requestHeaders.set("x-store-business-slug", resolved.businessSlug);
      if (resolved.branchSlug) {
        requestHeaders.set("x-store-branch-slug", resolved.branchSlug);
      }

      return NextResponse.rewrite(targetUrl, {
        request: { headers: requestHeaders },
      });
    }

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
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
