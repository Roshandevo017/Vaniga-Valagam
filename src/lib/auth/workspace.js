import crypto from "node:crypto";
import { signSessionToken } from "@/lib/auth/crypto";
import { getDefaultRouteForRole } from "@/lib/auth/rbac";
import {
  apiSuccess,
  attachSessionCookie,
  buildSessionPayload,
  isHttpsRequest,
} from "@/lib/auth/session";
import {
  findUserProfileByAuthUid,
  invalidateAuthContextCache,
  registerActiveSession,
  resolveAuthContextByUid,
  resolveImpersonationContext,
  revokeSessionId,
} from "@/lib/auth/store";
import { recordPlatformAudit } from "@/lib/admin/service";
import { isValidUuid } from "@/lib/branch/service";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";

const Q_ALL_ACTIVE_BUSINESSES = `
  query ListAllBusinessesForWorkspace {
    businesses {
      id
      name
      slug
      businessType
      logoUrl
      status
      isActive
    }
  }
`;

const Q_USER_BUSINESSES = `
  query ListUserBusinessesForWorkspace($userId: UUID!) {
    businessMemberships(where: { userId: { eq: $userId } }) {
      id
      status
      isActive
      business {
        id
        name
        slug
        businessType
        logoUrl
        status
        statusReason
        isActive
      }
    }
  }
`;

export async function getAvailableWorkspacesForSession(session) {
  if (!session?.authenticated || !session?.user?.authUid) {
    return {
      ok: false,
      status: 401,
      code: "UNAUTHORIZED",
      message: "Authentication required.",
    };
  }

  const profile = await findUserProfileByAuthUid(session.user.authUid);
  if (!profile || !profile.isActive) {
    return {
      ok: false,
      status: 403,
      code: "ACCOUNT_DISABLED",
      message: "Account is inactive or unavailable.",
    };
  }

  const isSuperAdmin = Boolean(profile.isSuperAdmin || profile.isPlatformAdmin);

  if (isSuperAdmin) {
    const data = await executeAdminGraphql(Q_ALL_ACTIVE_BUSINESSES, {});
    const businesses = (data?.businesses || [])
      .filter((b) => b.status !== "ARCHIVED")
      .map((b) => ({
        id: b.id,
        name: b.name,
        slug: b.slug,
        businessType: b.businessType || null,
        logoUrl: b.logoUrl || null,
        status: b.status || (b.isActive ? "ACTIVE" : "SUSPENDED"),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    const activeWorkspace = session.impersonation?.active
      ? {
          type: "BUSINESS",
          id: session.business?.id || session.impersonation.businessId,
          name: session.business?.name || session.impersonation.businessName,
        }
      : {
          type: "SUPER_ADMIN",
          id: "SUPER_ADMIN",
          name: "Super Admin Console",
        };

    return {
      ok: true,
      data: {
        isSuperAdmin: true,
        impersonating: Boolean(session.impersonation?.active),
        activeWorkspace,
        businesses,
      },
    };
  }

  const memData = await executeAdminGraphql(Q_USER_BUSINESSES, {
    userId: profile.id,
  });
  const activeMemberships = (memData?.businessMemberships || []).filter(
    (m) => m.isActive && m.status === "ACTIVE" && m.business?.status !== "ARCHIVED"
  );
  const businesses = activeMemberships
    .filter(
      (m) =>
        m.business?.isActive &&
        !["PENDING", "REJECTED", "SUSPENDED", "BLOCKED"].includes(
          String(m.business?.status || "ACTIVE").toUpperCase()
        )
    )
    .map((m) => ({
      id: m.business.id,
      name: m.business.name,
      slug: m.business.slug,
      businessType: m.business.businessType || null,
      logoUrl: m.business.logoUrl || null,
      status: m.business.status || "ACTIVE",
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const pendingApplications = activeMemberships
    .filter((m) => {
      const st = String(m.business?.status || "").toUpperCase();
      return st === "PENDING" || st === "REJECTED";
    })
    .map((m) => ({
      id: m.business.id,
      name: m.business.name,
      slug: m.business.slug,
      businessType: m.business.businessType || null,
      logoUrl: m.business.logoUrl || null,
      status: String(m.business.status || "PENDING").toUpperCase(),
      statusReason: m.business.statusReason || null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    ok: true,
    data: {
      isSuperAdmin: false,
      impersonating: false,
      activeWorkspace: session.business
        ? {
            type: "BUSINESS",
            id: session.business.id,
            name: session.business.name,
          }
        : null,
      businesses,
      pendingApplications,
    },
  };
}

/**
 * Shared server-side workspace switching & business inspection service.
 * Used by both the Workspace Switcher and the Super Admin "Login as Business" button.
 */
export async function switchWorkspaceForSession(session, body, request = null) {
  if (!session?.authenticated || !session?.user?.authUid) {
    return {
      ok: false,
      status: 401,
      code: "UNAUTHORIZED",
      message: "Authentication required.",
    };
  }

  const profile = await findUserProfileByAuthUid(session.user.authUid);
  if (!profile || !profile.isActive) {
    return {
      ok: false,
      status: 403,
      code: "ACCOUNT_DISABLED",
      message: "Account is inactive or unavailable.",
    };
  }

  const isSuperAdmin = Boolean(profile.isSuperAdmin || profile.isPlatformAdmin);
  const type = String(body?.type || "BUSINESS").trim().toUpperCase();

  // 1. Switch to Super Admin Console (or exit business inspection)
  if (type === "SUPER_ADMIN") {
    if (!isSuperAdmin) {
      return {
        ok: false,
        status: 403,
        code: "FORBIDDEN",
        message: "Super Admin authorization is required.",
      };
    }

    if (session.impersonation?.active) {
      await recordPlatformAudit({
        actorUserId: profile.id,
        action: "LOGIN_AS_BUSINESS_ENDED",
        targetType: "BUSINESS",
        targetId: session.impersonation.businessId,
        businessName: session.impersonation.businessName,
        reason: session.impersonation.reason || null,
        summary: `Super Admin ended inspection session for "${session.impersonation.businessName}"`,
        metadata: {
          startedAt: session.impersonation.startedAt,
          endedAt: new Date().toISOString(),
        },
      });
    }

    const authContext = await resolveAuthContextByUid(profile.authUid);
    if (!authContext.ok) {
      return {
        ok: false,
        status: authContext.status || 403,
        code: authContext.code,
        message: authContext.message,
      };
    }

    const payload = buildSessionPayload(authContext, null);
    const token = signSessionToken(payload);
    if (session.jti) {
      await revokeSessionId(session.jti, {
        userId: profile.id,
        roleCode: session.user?.role || null,
        businessId: session.business?.id || null,
      });
    }
    await registerActiveSession({
      jti: payload.jti,
      userId: profile.id,
      businessId: null,
      businessName: null,
      roleCode: authContext.user.role,
    });
    const response = apiSuccess({
      switched: true,
      restored: true,
      workspaceType: "SUPER_ADMIN",
      redirectTo: "/admin",
    });
    return {
      ok: true,
      response: attachSessionCookie(response, token, isHttpsRequest(request)),
    };
  }

  // 2. Switch to a Business workspace
  if (type !== "BUSINESS") {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Workspace type must be SUPER_ADMIN or BUSINESS.",
    };
  }

  const businessId = String(body?.businessId || session?.business?.id || "").trim();
  if (!isValidUuid(businessId)) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Valid businessId is required.",
    };
  }

  // 2a. Super Admin -> Audited Business Inspection Session
  if (isSuperAdmin) {
    const impContext = await resolveImpersonationContext(profile.authUid, businessId);
    if (!impContext.ok) {
      return {
        ok: false,
        status: impContext.status || 404,
        code: impContext.code,
        message: impContext.message,
      };
    }

    if (
      session.impersonation?.active &&
      session.impersonation.businessId !== impContext.business.id
    ) {
      await recordPlatformAudit({
        actorUserId: profile.id,
        action: "LOGIN_AS_BUSINESS_ENDED",
        targetType: "BUSINESS",
        targetId: session.impersonation.businessId,
        businessName: session.impersonation.businessName,
        reason: session.impersonation.reason || null,
        summary: `Super Admin ended inspection session for "${session.impersonation.businessName}"`,
        metadata: {
          startedAt: session.impersonation.startedAt,
          endedAt: new Date().toISOString(),
        },
      });
    }

    const reason = body?.reason ? String(body.reason).trim().slice(0, 200) : null;
    const startedAt = new Date().toISOString();
    const nowMs = Date.now();
    const nowSec = Math.floor(nowMs / 1000);

    await recordPlatformAudit({
      actorUserId: profile.id,
      action: "LOGIN_AS_BUSINESS_STARTED",
      targetType: "BUSINESS",
      targetId: impContext.business.id,
      businessName: impContext.business.name,
      reason,
      summary: `Super Admin started inspection session for "${impContext.business.name}"`,
      metadata: { startedAt },
    });

    const payload = {
      jti: crypto.randomUUID(),
      sub: profile.id,
      authUid: profile.authUid,
      businessId: impContext.business.id,
      activeBranchId: impContext.authorizedBranches?.[0]?.id || null,
      impersonatingBusinessId: impContext.business.id,
      impersonationReason: reason,
      impersonationStartedAt: startedAt,
      role: impContext.user.role,
      permissions: impContext.user.permissions,
      iat: nowSec,
      iatMs: nowMs,
      exp: nowSec + 3600,
    };

    const token = signSessionToken(payload);
    if (session.jti) {
      await revokeSessionId(session.jti, {
        userId: profile.id,
        roleCode: session.user?.role || null,
        businessId: session.business?.id || null,
      });
    }
    await registerActiveSession({
      jti: payload.jti,
      userId: profile.id,
      businessId: impContext.business.id,
      businessName: impContext.business.name,
      roleCode: impContext.user.role,
    });
    const response = apiSuccess({
      switched: true,
      impersonating: true,
      workspaceType: "BUSINESS",
      businessId: impContext.business.id,
      businessName: impContext.business.name,
      businessType: impContext.business.businessType || null,
      logoUrl: impContext.business.logoUrl || null,
      redirectTo: "/dashboard",
    });
    return {
      ok: true,
      response: attachSessionCookie(response, token, isHttpsRequest(request)),
    };
  }

  // 2b. Normal Business User -> Validate Active Membership in PostgreSQL
  invalidateAuthContextCache(profile.authUid);
  const authContext = await resolveAuthContextByUid(profile.authUid, businessId);
  if (!authContext.ok) {
    return {
      ok: false,
      status: authContext.status || 403,
      code: authContext.code,
      message: authContext.message,
    };
  }

  if (authContext.business?.id !== businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "You are not authorized to switch to this business.",
    };
  }

  const payload = buildSessionPayload(authContext, null);
  const token = signSessionToken(payload);
  if (session.jti) {
    await revokeSessionId(session.jti, {
      userId: profile.id,
      roleCode: session.user?.role || null,
      businessId: session.business?.id || null,
    });
  }
  await registerActiveSession({
    jti: payload.jti,
    userId: profile.id,
    businessId: authContext.business?.id || null,
    businessName: authContext.business?.name || null,
    roleCode: authContext.user.role,
  });
  const redirectTo = getDefaultRouteForRole(authContext.user.role);
  const response = apiSuccess({
    switched: true,
    impersonating: false,
    workspaceType: "BUSINESS",
    businessId: authContext.business.id,
    businessName: authContext.business.name,
    businessType: authContext.business.businessType || null,
    logoUrl: authContext.business.logoUrl || null,
    redirectTo,
  });
  return {
    ok: true,
    response: attachSessionCookie(response, token, isHttpsRequest(request)),
  };
}
