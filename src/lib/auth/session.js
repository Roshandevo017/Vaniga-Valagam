import crypto from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { AUTH_CONFIG } from "./config";
import { signSessionToken, verifySessionToken } from "./crypto";
import { getDefaultRouteForRole, USER_ROLES } from "./rbac";
import {
  findUserProfileByAuthUid,
  getFirebaseEmailVerificationStatus,
  isSessionRevokedPersistent,
  registerActiveSession,
  resolveAuthContextByUid,
  resolveImpersonationContext,
} from "./store";

export function isBusinessWideRole(role) {
  return (
    role === USER_ROLES.BUSINESS_OWNER || role === USER_ROLES.BUSINESS_ADMIN
  );
}

export function resolveBranchSelection(authContext, requestedBranchId = null) {
  const branches = authContext?.authorizedBranches || [];
  const businessWide = isBusinessWideRole(authContext?.user?.role);
  const raw = requestedBranchId ? String(requestedBranchId).trim() : "";

  if (raw.toUpperCase() === "ALL" && businessWide && branches.length > 0) {
    return {
      activeBranchId: "ALL",
      activeBranch: null,
      branchScope: "ALL",
    };
  }

  if (raw && raw.toUpperCase() !== "ALL") {
    const matched = branches.find((b) => b.id === raw);
    if (matched) {
      return {
        activeBranchId: matched.id,
        activeBranch: matched,
        branchScope: "SINGLE",
      };
    }
  }

  const fallback = branches[0] || null;
  return {
    activeBranchId: fallback?.id || null,
    activeBranch: fallback,
    branchScope: fallback ? "SINGLE" : "NONE",
  };
}

/**
 * Authoritative server-side branch scope resolver for APIs.
 * Never treats missing branchId as "all" when a specific branch is active.
 */
export function resolveEffectiveBranchScope(session, requestedBranchId = null) {
  const authorizedBranches = session?.authorizedBranches || [];
  const authorizedIds = authorizedBranches.map((b) => b.id);
  const businessWide = isBusinessWideRole(session?.user?.role);
  const raw = requestedBranchId ? String(requestedBranchId).trim() : "";
  const wantsAll = raw.toLowerCase() === "all";

  if (raw && !wantsAll) {
    if (!authorizedIds.includes(raw)) {
      return {
        ok: false,
        status: 403,
        code: "FORBIDDEN",
        message: "You do not have access to the requested branch.",
      };
    }
    return {
      ok: true,
      branchId: raw,
      restrictToAuthorized: true,
      authorizedBranchIds: [raw],
      branchScope: "SINGLE",
    };
  }

  // When a specific branch is selected in the active session, enforce it across APIs
  // even if a client passes branchId="" or branchId="all" by default.
  if (session?.branchScope !== "ALL" && session?.activeBranch?.id) {
    return {
      ok: true,
      branchId: session.activeBranch.id,
      restrictToAuthorized: true,
      authorizedBranchIds: [session.activeBranch.id],
      branchScope: "SINGLE",
    };
  }

  if (session?.branchScope === "ALL" && businessWide && authorizedIds.length > 0) {
    return {
      ok: true,
      branchId: "all",
      restrictToAuthorized: false,
      authorizedBranchIds: authorizedIds,
      branchScope: "ALL",
    };
  }

  // Fail closed when no active branch is selected and user is not in business-wide ALL scope
  return {
    ok: true,
    branchId: null,
    restrictToAuthorized: true,
    authorizedBranchIds: [],
    branchScope: "NONE",
  };
}

export function apiSuccess(data, status = 200) {
  return NextResponse.json(
    {
      success: true,
      data,
      meta: {
        requestId: `req_${crypto.randomUUID().slice(0, 12)}`,
        timestamp: new Date().toISOString(),
      },
    },
    { status }
  );
}

export function apiError(code, message, status = 400, details = undefined) {
  return NextResponse.json(
    {
      success: false,
      error: {
        code,
        message,
        ...(details ? { details } : {}),
      },
      meta: {
        requestId: `req_${crypto.randomUUID().slice(0, 12)}`,
        timestamp: new Date().toISOString(),
      },
    },
    { status }
  );
}

export function isHttpsRequest(request) {
  if (
    process.env.NODE_ENV === "production" &&
    String(process.env.ALLOW_INSECURE_LOCAL_COOKIES || "").toLowerCase() !== "true"
  ) {
    return true;
  }
  if (!request) return false;
  if (String(process.env.TRUST_PROXY || "").trim().toLowerCase() === "true") {
    const forwardedProto = request.headers?.get("x-forwarded-proto");
    if (forwardedProto) {
      return forwardedProto.split(",")[0].trim().toLowerCase() === "https";
    }
  }
  return request.nextUrl?.protocol === "https:";
}

export function attachSessionCookie(response, token, secure = false) {
  response.cookies.set(AUTH_CONFIG.sessionCookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: AUTH_CONFIG.sessionTtlSeconds,
  });
  return response;
}

export function clearSessionCookie(response, secure = false) {
  response.cookies.set(AUTH_CONFIG.sessionCookieName, "", {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 0,
  });
  return response;
}

export function attachCustomerSessionCookie(response, token, secure = false) {
  response.cookies.set(AUTH_CONFIG.customerSessionCookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: AUTH_CONFIG.sessionTtlSeconds,
  });
  return response;
}

export function clearCustomerSessionCookie(response, secure = false) {
  response.cookies.set(AUTH_CONFIG.customerSessionCookieName, "", {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 0,
  });
  return response;
}

export function buildSessionPayload(authContext, activeBranchId = null) {
  const nowMs = Date.now();
  const nowSec = Math.floor(nowMs / 1000);
  const { user, business } = authContext;
  const resolved = resolveBranchSelection(authContext, activeBranchId);

  return {
    jti: crypto.randomUUID(),
    sub: user.id,
    authUid: user.authUid,
    businessId: business?.id || null,
    activeBranchId: resolved.activeBranchId,
    role: user.role,
    permissions: user.permissions,
    iat: nowSec,
    iatMs: nowMs,
    exp: nowSec + AUTH_CONFIG.sessionTtlSeconds,
  };
}

/**
 * Per-request memoized auth context loader keyed strictly by primitive identity
 * claims so React cache() deduplicates repeated calls inside a single Server
 * Component render tree without ever sharing state across requests or users.
 */
const getRequestScopedAuthContext = cache(
  async (authUid, businessIdKey, impersonatingBusinessIdKey) => {
    if (impersonatingBusinessIdKey) {
      return resolveImpersonationContext(authUid, impersonatingBusinessIdKey);
    }
    return resolveAuthContextByUid(authUid, businessIdKey || null);
  }
);

/**
 * Per-request memoized customer profile & verification loader keyed by authUid.
 */
const getRequestScopedCustomerContext = cache(async (authUid) => {
  const profile = await findUserProfileByAuthUid(authUid);
  if (!profile || !profile.isActive) {
    return { profile, fbStatus: null };
  }
  const fbStatus = await getFirebaseEmailVerificationStatus(authUid).catch(() => null);
  return { profile, fbStatus };
});

/**
 * Verifies the HTTP-only session cookie and re-validates user, business,
 * branch, and role context directly from PostgreSQL via Firebase Data Connect.
 */
export async function getServerSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_CONFIG.sessionCookieName)?.value;
  if (!token) {
    return { authenticated: false, reason: "missing" };
  }

  const verified = verifySessionToken(token);
  if (!verified.valid) {
    return { authenticated: false, reason: verified.reason };
  }

  const { payload } = verified;
  const revocation = await isSessionRevokedPersistent({
    jti: payload.jti,
    userId: payload.sub,
    iat: payload.iat,
    iatMs: payload.iatMs,
  });
  if (revocation.revoked) {
    return { authenticated: false, reason: revocation.reason || "revoked" };
  }

  if (payload.impersonatingBusinessId) {
    const impContext = await getRequestScopedAuthContext(
      payload.authUid,
      "",
      payload.impersonatingBusinessId
    );
    if (!impContext.ok) {
      return { authenticated: false, reason: impContext.code };
    }
    const branchSelection = resolveBranchSelection(
      impContext,
      payload.activeBranchId
    );
    return {
      authenticated: true,
      jti: payload.jti,
      expiresAt: new Date(payload.exp * 1000).toISOString(),
      redirectTo: "/dashboard",
      user: impContext.user,
      business: impContext.business,
      activeBranch: branchSelection.activeBranch,
      branchScope: branchSelection.branchScope,
      authorizedBranches: impContext.authorizedBranches,
      authorizedBusinesses: [],
      hasSuperAdminAccess: true,
      impersonation: {
        active: true,
        originalAdminId: impContext.originalAdminId,
        originalAdminName: impContext.originalAdminName,
        businessId: impContext.business.id,
        businessName: impContext.business.name,
        reason: payload.impersonationReason || null,
        startedAt: payload.impersonationStartedAt || null,
      },
    };
  }

  if (payload.role === "CUSTOMER") {
    return { authenticated: false, reason: "INVALID_SESSION_TYPE" };
  }

  const context = await getRequestScopedAuthContext(
    payload.authUid,
    payload.businessId || "",
    ""
  );
  if (!context.ok) {
    return { authenticated: false, reason: context.code };
  }

  const branchSelection = resolveBranchSelection(context, payload.activeBranchId);

  return {
    authenticated: true,
    jti: payload.jti,
    expiresAt: new Date(payload.exp * 1000).toISOString(),
    redirectTo: getDefaultRouteForRole(context.user.role),
    user: context.user,
    business: context.business,
    activeBranch: branchSelection.activeBranch,
    branchScope: branchSelection.branchScope,
    authorizedBranches: context.authorizedBranches,
    authorizedBusinesses: context.authorizedBusinesses || [],
    hasSuperAdminAccess: Boolean(context.user?.isSuperAdmin),
  };
}

/**
 * Verifies the independent HTTP-only customer session cookie (`vv_customer_session`).
 * Never reads or interferes with the business/admin `vv_session` cookie.
 */
export async function getCustomerServerSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_CONFIG.customerSessionCookieName)?.value;
  if (!token) {
    return { authenticated: false, reason: "missing" };
  }

  const verified = verifySessionToken(token);
  if (!verified.valid) {
    return { authenticated: false, reason: verified.reason };
  }

  const { payload } = verified;
  const revocation = await isSessionRevokedPersistent({
    jti: payload.jti,
    userId: payload.sub,
    iat: payload.iat,
    iatMs: payload.iatMs,
  });
  if (revocation.revoked) {
    return { authenticated: false, reason: revocation.reason || "revoked" };
  }

  if (payload.role !== "CUSTOMER") {
    return { authenticated: false, reason: "INVALID_SESSION_TYPE" };
  }

  const { profile, fbStatus } = await getRequestScopedCustomerContext(payload.authUid);
  if (!profile) {
    return { authenticated: false, reason: "PROFILE_NOT_FOUND" };
  }
  if (!profile.isActive) {
    return { authenticated: false, reason: "ACCOUNT_DISABLED" };
  }

  if (fbStatus?.exists && fbStatus.disabled) {
    return { authenticated: false, reason: "ACCOUNT_DISABLED" };
  }
  if (fbStatus?.exists && fbStatus.email && !fbStatus.emailVerified) {
    return { authenticated: false, reason: "EMAIL_NOT_VERIFIED" };
  }

  return {
    authenticated: true,
    isCustomer: true,
    jti: payload.jti,
    expiresAt: new Date(payload.exp * 1000).toISOString(),
    redirectTo: "/customer/account",
    user: {
      id: profile.id,
      authUid: profile.authUid,
      fullName: profile.fullName,
      email: profile.email,
      phone: profile.phone,
      isSuperAdmin: false,
      role: "CUSTOMER",
      permissions: [],
      modulePermissions: null,
    },
    business: null,
    activeBranch: null,
    branchScope: null,
    authorizedBranches: [],
    authorizedBusinesses: [],
    hasSuperAdminAccess: false,
  };
}

export async function createSessionResponse(
  authContext,
  activeBranchId = null,
  secure = false
) {
  const payload = buildSessionPayload(authContext, activeBranchId);
  const token = signSessionToken(payload);
  const branchSelection = resolveBranchSelection(
    authContext,
    payload.activeBranchId
  );

  await registerActiveSession({
    jti: payload.jti,
    userId: authContext.user.id,
    businessId: authContext.business?.id || null,
    businessName: authContext.business?.name || null,
    roleCode: authContext.user.role,
  });

  const response = apiSuccess({
    redirectTo: getDefaultRouteForRole(authContext.user.role),
    expiresAt: new Date(payload.exp * 1000).toISOString(),
    user: authContext.user,
    business: authContext.business,
    activeBranch: branchSelection.activeBranch,
    branchScope: branchSelection.branchScope,
    authorizedBranches: authContext.authorizedBranches,
  });

  return attachSessionCookie(response, token, secure);
}
