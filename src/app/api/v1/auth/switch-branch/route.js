import crypto from "node:crypto";
import { AUTH_CONFIG } from "@/lib/auth/config";
import { signSessionToken } from "@/lib/auth/crypto";
import {
  apiError,
  apiSuccess,
  attachSessionCookie,
  createSessionResponse,
  getServerSession,
  isBusinessWideRole,
  isHttpsRequest,
  resolveBranchSelection,
} from "@/lib/auth/session";
import {
  registerActiveSession,
  resolveAuthContextByUid,
  resolveImpersonationContext,
  revokeSessionId,
} from "@/lib/auth/store";

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "Active business context is required.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const rawBranchId = String(body?.branchId || "").trim();
  if (!rawBranchId) {
    return apiError("VALIDATION_ERROR", "Target branchId is required.", 422);
  }

  const wantsAll = rawBranchId.toUpperCase() === "ALL";
  const businessWide = isBusinessWideRole(session.user?.role);

  if (wantsAll) {
    if (!businessWide) {
      return apiError(
        "FORBIDDEN",
        "Only Business Owners and Business Admins can view all branches.",
        403
      );
    }
  } else {
    const isAuthorizedBranch = (session.authorizedBranches || []).some(
      (b) => b.id === rawBranchId
    );
    if (!isAuthorizedBranch) {
      return apiError(
        "FORBIDDEN",
        "You do not have access to the requested branch.",
        403
      );
    }
  }

  const targetBranchId = wantsAll ? "ALL" : rawBranchId;
  const secure = isHttpsRequest(request);

  // Preserve Super Admin business inspection session when switching branches
  if (session.impersonation?.active) {
    const impContext = await resolveImpersonationContext(
      session.user.authUid,
      session.impersonation.businessId
    );
    if (!impContext.ok) {
      return apiError(impContext.code, impContext.message, impContext.status);
    }

    const selection = resolveBranchSelection(impContext, targetBranchId);
    const nowMs = Date.now();
    const nowSec = Math.floor(nowMs / 1000);
    const payload = {
      jti: crypto.randomUUID(),
      sub: impContext.originalAdminId,
      authUid: impContext.user.authUid,
      businessId: null,
      activeBranchId: selection.activeBranchId,
      role: impContext.user.role,
      permissions: impContext.user.permissions,
      impersonatingBusinessId: impContext.business.id,
      impersonationReason: session.impersonation.reason || null,
      impersonationStartedAt: session.impersonation.startedAt || null,
      iat: nowSec,
      iatMs: nowMs,
      exp: nowSec + AUTH_CONFIG.sessionTtlSeconds,
    };

    const token = signSessionToken(payload);
    await revokeSessionId(session.jti, {
      userId: session.user.id,
      roleCode: session.user.role,
      businessId: session.business?.id || null,
    });
    await registerActiveSession({
      jti: payload.jti,
      userId: impContext.originalAdminId,
      businessId: impContext.business.id,
      businessName: impContext.business.name,
      roleCode: impContext.user.role,
    });
    const response = apiSuccess({
      redirectTo: "/dashboard",
      expiresAt: new Date(payload.exp * 1000).toISOString(),
      user: impContext.user,
      business: impContext.business,
      activeBranch: selection.activeBranch,
      branchScope: selection.branchScope,
      authorizedBranches: impContext.authorizedBranches,
    });
    return attachSessionCookie(response, token, secure);
  }

  const context = await resolveAuthContextByUid(
    session.user.authUid,
    session.business?.id || null
  );
  if (!context.ok) {
    return apiError(context.code, context.message, context.status);
  }

  await revokeSessionId(session.jti, {
    userId: session.user.id,
    roleCode: session.user.role,
    businessId: session.business?.id || null,
  });
  return createSessionResponse(context, targetBranchId, secure);
}
