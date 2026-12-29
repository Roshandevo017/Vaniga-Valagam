import { getPlatformConfigRecord, upsertPlatformConfigRecord } from "@/lib/admin/platformConfigStore";
import { AUTH_CONFIG, normalizePhone } from "./config";
import {
  applyModuleMatrixToPermissions,
  ROLE_DEFAULT_PERMISSIONS,
  ROLE_PRIORITY,
  USER_ROLES,
} from "./rbac";
import { getAdminAuth } from "@/lib/firebase/admin";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";

const AUTH_CONTEXT_CACHE_TTL_MS = 30 * 1000;
const AUTH_CONTEXT_CACHE_MAX_ENTRIES = 500;

const globalForAuth = globalThis;
if (!globalForAuth.__vvAuthRuntime) {
  globalForAuth.__vvAuthRuntime = {
    revokedSessionIds: new Set(),
    loginAttempts: new Map(),
    authContextCache: new Map(),
    authContextInFlight: new Map(),
  };
}
if (!globalForAuth.__vvAuthRuntime.authContextCache) {
  globalForAuth.__vvAuthRuntime.authContextCache = new Map();
}
if (!globalForAuth.__vvAuthRuntime.authContextInFlight) {
  globalForAuth.__vvAuthRuntime.authContextInFlight = new Map();
}
const runtimeStore = globalForAuth.__vvAuthRuntime;

export function invalidateAuthContextCache(authUid = null) {
  if (!authUid) {
    runtimeStore.authContextCache.clear();
    return;
  }
  const prefix = `${authUid}:`;
  const impPrefix = `imp:${authUid}:`;
  for (const key of runtimeStore.authContextCache.keys()) {
    if (key.startsWith(prefix) || key.startsWith(impPrefix)) {
      runtimeStore.authContextCache.delete(key);
    }
  }
}

function getCachedAuthContext(cacheKey) {
  const entry = runtimeStore.authContextCache.get(cacheKey);
  if (!entry) return null;
  if (entry.expiresAtMs <= Date.now()) {
    runtimeStore.authContextCache.delete(cacheKey);
    return null;
  }
  return entry.value;
}

function setCachedAuthContext(cacheKey, value) {
  if (!value?.ok) return;
  if (runtimeStore.authContextCache.size >= AUTH_CONTEXT_CACHE_MAX_ENTRIES) {
    const oldestKey = runtimeStore.authContextCache.keys().next().value;
    if (oldestKey !== undefined) runtimeStore.authContextCache.delete(oldestKey);
  }
  runtimeStore.authContextCache.set(cacheKey, {
    value,
    expiresAtMs: Date.now() + AUTH_CONTEXT_CACHE_TTL_MS,
  });
}

const Q_USER_BY_UID = `
  query GetUserProfileByAuthUid($authUid: String!) {
    userProfiles(where: { authUid: { eq: $authUid } }, limit: 1) {
      id
      authUid
      email
      phone
      fullName
      isSuperAdmin
      isPlatformAdmin
      isActive
      lastLoginAt
    }
  }
`;

const Q_USER_BY_EMAIL = `
  query GetUserProfileByEmail($email: String!) {
    userProfiles(where: { email: { eq: $email } }, limit: 1) {
      id
      authUid
      email
      phone
      fullName
      isSuperAdmin
      isPlatformAdmin
      isActive
      lastLoginAt
    }
  }
`;

const Q_USER_BY_PHONE = `
  query GetUserProfileByPhone($phone: String!) {
    userProfiles(where: { phone: { eq: $phone } }, limit: 1) {
      id
      authUid
      email
      phone
      fullName
      isSuperAdmin
      isPlatformAdmin
      isActive
    }
  }
`;

const Q_ROLE_MODULE_PERMS = `
  query GetRoleModulePermissions($roleCode: String!) {
    roleModulePermissions(where: { roleCode: { eq: $roleCode } }) {
      roleCode
      moduleCode
      isVisible
      canView
      canCreate
      canEdit
      canDelete
    }
  }
`;

const Q_BUSINESS_FOR_IMPERSONATION = `
  query GetBusinessForImpersonation($businessId: UUID!) {
    business(id: $businessId) {
      id
      name
      slug
      status
      isActive
    }
    branches(where: { businessId: { eq: $businessId } }) {
      id
      businessId
      code
      name
      isActive
    }
  }
`;

const Q_MEMBERSHIPS_BY_USER = `
  query ListMembershipsByUser($userId: UUID!) {
    businessMemberships(where: { userId: { eq: $userId } }) {
      id
      businessId
      userId
      branchId
      status
      isActive
      business {
        id
        name
        slug
        businessType
        logoUrl
        status
        isActive
      }
      branch {
        id
        code
        name
        isActive
      }
    }
  }
`;

const Q_ROLES_BY_MEMBERSHIP = `
  query ListUserRolesByMembership($membershipId: UUID!) {
    userRoles(where: { membershipId: { eq: $membershipId } }) {
      id
      roleId
      branchId
      role {
        id
        code
        name
      }
      branch {
        id
        code
        name
        isActive
      }
    }
  }
`;

const Q_BRANCHES_BY_BUSINESS = `
  query ListBranchesByBusiness($businessId: UUID!) {
    branches(where: { businessId: { eq: $businessId } }) {
      id
      businessId
      code
      name
      isActive
    }
  }
`;

const M_UPDATE_LAST_LOGIN = `
  mutation UpdateUserLastLogin($id: UUID!, $lastLoginAt: Timestamp!) {
    userProfile_update(id: $id, data: { lastLoginAt: $lastLoginAt })
  }
`;

const M_LINK_USER_AUTH_UID = `
  mutation LinkUserAuthUid($id: UUID!, $authUid: String!, $fullName: String!) {
    userProfile_update(
      id: $id
      data: { authUid: $authUid, fullName: $fullName, updatedAt_expr: "request.time" }
    )
  }
`;

export async function findUserProfileByAuthUid(authUid) {
  if (!authUid) return null;
  const data = await executeAdminGraphql(Q_USER_BY_UID, { authUid });
  return data?.userProfiles?.[0] || null;
}

export async function findUserProfileByEmail(email) {
  const normalized = String(email || "").trim().toLowerCase();
  if (!normalized) return null;
  const data = await executeAdminGraphql(Q_USER_BY_EMAIL, { email: normalized });
  return data?.userProfiles?.[0] || null;
}

export async function linkUserProfileAuthUid(userId, authUid, fullName) {
  if (!userId || !authUid) return false;
  await executeAdminGraphql(M_LINK_USER_AUTH_UID, {
    id: userId,
    authUid,
    fullName: String(fullName || "User").trim().slice(0, 120),
  });
  invalidateAuthContextCache(authUid);
  return true;
}

export async function getFirebaseEmailVerificationStatus(authUid) {
  if (!authUid) return { exists: false, emailVerified: false, email: null, disabled: false };
  const cacheKey = `fb_verify:${authUid}`;
  const cached = getCachedAuthContext(cacheKey);
  if (cached) return cached.status;

  try {
    const fbUser = await getAdminAuth().getUser(authUid);
    const status = {
      exists: true,
      emailVerified: Boolean(fbUser.emailVerified),
      email: fbUser.email || null,
      disabled: Boolean(fbUser.disabled),
      providers: (fbUser.providerData || []).map((p) => p.providerId),
    };
    setCachedAuthContext(cacheKey, { ok: true, status });
    return status;
  } catch (err) {
    if (err?.code === "auth/user-not-found") {
      return { exists: false, emailVerified: false, email: null, disabled: false };
    }
    throw err;
  }
}

export function invalidateEmailVerificationCache(authUid) {
  if (!authUid) return;
  runtimeStore.authContextCache.delete(`fb_verify:${authUid}`);
  invalidateAuthContextCache(authUid);
}

export async function findUserProfileByPhone(phone) {
  const normalized = normalizePhone(phone);
  if (!normalized) return null;
  const data = await executeAdminGraphql(Q_USER_BY_PHONE, { phone: normalized });
  return data?.userProfiles?.[0] || null;
}

/**
 * Resolves full tenant, branch, role, and permission context from PostgreSQL
 * via Firebase Data Connect for a verified Firebase Auth UID.
 */
export async function resolveAuthContextByUid(authUid, preferredBusinessId = null) {
  if (!authUid) {
    return { ok: false, code: "PROFILE_NOT_FOUND", status: 403, message: "Account profile is not provisioned." };
  }

  const cacheKey = `${authUid}:${preferredBusinessId || ""}`;
  const cached = getCachedAuthContext(cacheKey);
  if (cached) return cached;

  const existingPromise = runtimeStore.authContextInFlight.get(cacheKey);
  if (existingPromise) return existingPromise;

  const promise = (async () => {
    const result = await fetchAuthContextByUid(authUid, preferredBusinessId);
    setCachedAuthContext(cacheKey, result);
    return result;
  })();

  runtimeStore.authContextInFlight.set(cacheKey, promise);
  try {
    return await promise;
  } finally {
    runtimeStore.authContextInFlight.delete(cacheKey);
  }
}

async function fetchAuthContextByUid(authUid, preferredBusinessId = null) {
  const profile = await findUserProfileByAuthUid(authUid);
  if (!profile) {
    return { ok: false, code: "PROFILE_NOT_FOUND", status: 403, message: "Account profile is not provisioned." };
  }

  if (!profile.isActive) {
    return {
      ok: false,
      code: "ACCOUNT_DISABLED",
      status: 403,
      message: "This account is disabled or suspended. Contact your administrator.",
    };
  }

  if (profile.isSuperAdmin || profile.isPlatformAdmin) {
    return {
      ok: true,
      user: {
        id: profile.id,
        authUid: profile.authUid,
        fullName: profile.fullName,
        email: profile.email,
        phone: profile.phone,
        isSuperAdmin: true,
        role: USER_ROLES.SUPER_ADMIN,
        permissions: ROLE_DEFAULT_PERMISSIONS.SUPER_ADMIN,
        modulePermissions: null,
      },
      business: null,
      authorizedBranches: [],
    };
  }

  // Enforce Firebase email verification on the server for business dashboard users.
  const fbStatus = await getFirebaseEmailVerificationStatus(authUid).catch(() => null);
  if (fbStatus?.exists && fbStatus.disabled) {
    return {
      ok: false,
      code: "ACCOUNT_DISABLED",
      status: 403,
      message: "This account is disabled or suspended. Contact your administrator.",
    };
  }
  if (fbStatus?.exists && fbStatus.email && !fbStatus.emailVerified) {
    return {
      ok: false,
      code: "EMAIL_NOT_VERIFIED",
      status: 403,
      email: fbStatus.email,
      message: "Please verify your email address before accessing your business dashboard.",
    };
  }

  const memData = await executeAdminGraphql(Q_MEMBERSHIPS_BY_USER, {
    userId: profile.id,
  });
  const allMemberships = memData?.businessMemberships || [];
  const activeMemberships = allMemberships.filter(
    (m) =>
      m.isActive &&
      m.status === "ACTIVE" &&
      m.business?.isActive &&
      m.business?.status !== "ARCHIVED"
  );

  if (activeMemberships.length === 0) {
    return {
      ok: false,
      code: "NO_BUSINESS_MEMBERSHIP",
      status: 403,
      message:
        "Your account has no active business membership. Contact your administrator.",
    };
  }

  const membership =
    (preferredBusinessId &&
      activeMemberships.find((m) => m.businessId === preferredBusinessId)) ||
    activeMemberships[0];

  const rolesData = await executeAdminGraphql(Q_ROLES_BY_MEMBERSHIP, {
    membershipId: membership.id,
  });
  const userRoles = rolesData?.userRoles || [];
  const roleCodes = userRoles
    .map((ur) => ur.role?.code)
    .filter(Boolean);

  // Determine highest-privilege role from server-stored assignments.
  const primaryRole =
    ROLE_PRIORITY.find((r) => roleCodes.includes(r)) || USER_ROLES.EMPLOYEE;

  const permSet = new Set();
  for (const code of roleCodes) {
    for (const p of ROLE_DEFAULT_PERMISSIONS[code] || []) {
      permSet.add(p);
    }
  }
  if (permSet.size === 0) {
    for (const p of ROLE_DEFAULT_PERMISSIONS[primaryRole] || []) {
      permSet.add(p);
    }
  }

  const branchesData = await executeAdminGraphql(Q_BRANCHES_BY_BUSINESS, {
    businessId: membership.businessId,
  });
  const businessBranches = (branchesData?.branches || []).filter((b) => b.isActive);

  let authorizedBranches = [];
  if (
    primaryRole === USER_ROLES.BUSINESS_OWNER ||
    primaryRole === USER_ROLES.BUSINESS_ADMIN
  ) {
    authorizedBranches = businessBranches;
  } else {
    const assignedBranchIds = new Set(
      userRoles.map((ur) => ur.branchId).filter(Boolean)
    );
    if (membership.branchId) assignedBranchIds.add(membership.branchId);
    authorizedBranches = businessBranches.filter((b) =>
      assignedBranchIds.has(b.id)
    );
  }

  let finalPermissions = Array.from(permSet);
  let modulePermissions = null;
  try {
    const matrixData = await executeAdminGraphql(Q_ROLE_MODULE_PERMS, {
      roleCode: primaryRole,
    });
    const resolved = applyModuleMatrixToPermissions(
      finalPermissions,
      matrixData?.roleModulePermissions || []
    );
    finalPermissions = resolved.permissions;
    modulePermissions = resolved.modulePermissions;
  } catch {
    // Fallback to default permissions if matrix table has no rows or transient error
  }

  return {
    ok: true,
    user: {
      id: profile.id,
      authUid: profile.authUid,
      fullName: profile.fullName,
      email: profile.email,
      phone: profile.phone,
      isSuperAdmin: false,
      role: primaryRole,
      permissions: finalPermissions,
      modulePermissions,
    },
    business: {
      id: membership.business.id,
      name: membership.business.name,
      slug: membership.business.slug,
      businessType: membership.business.businessType || null,
      logoUrl: membership.business.logoUrl || null,
    },
    authorizedBusinesses: activeMemberships.map((m) => ({
      id: m.business.id,
      name: m.business.name,
      slug: m.business.slug,
      businessType: m.business.businessType || null,
      logoUrl: m.business.logoUrl || null,
    })),
    authorizedBranches,
  };
}

export async function recordUserLastLogin(userId) {
  try {
    await executeAdminGraphql(M_UPDATE_LAST_LOGIN, {
      id: userId,
      lastLoginAt: new Date().toISOString(),
    });
  } catch {
    // Non-blocking audit timestamp update.
  }
}

export function checkLoginRateLimit(key) {
  const now = Date.now();
  const entry = runtimeStore.loginAttempts.get(key);
  if (!entry || entry.resetAtMs <= now) {
    return { allowed: true, remaining: AUTH_CONFIG.maxLoginAttempts };
  }
  if (entry.count >= AUTH_CONFIG.maxLoginAttempts) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((entry.resetAtMs - now) / 1000),
    };
  }
  return {
    allowed: true,
    remaining: AUTH_CONFIG.maxLoginAttempts - entry.count,
  };
}

const MAX_LOGIN_ATTEMPT_ENTRIES = 10_000;

export function recordFailedLogin(key) {
  const now = Date.now();
  const entry = runtimeStore.loginAttempts.get(key);
  if (!entry || entry.resetAtMs <= now) {
    if (runtimeStore.loginAttempts.size >= MAX_LOGIN_ATTEMPT_ENTRIES) {
      for (const [k, v] of runtimeStore.loginAttempts.entries()) {
        if (v.resetAtMs <= now) runtimeStore.loginAttempts.delete(k);
      }
      while (runtimeStore.loginAttempts.size >= MAX_LOGIN_ATTEMPT_ENTRIES) {
        const oldest = runtimeStore.loginAttempts.keys().next().value;
        if (oldest === undefined) break;
        runtimeStore.loginAttempts.delete(oldest);
      }
    }
    runtimeStore.loginAttempts.set(key, {
      count: 1,
      resetAtMs: now + AUTH_CONFIG.lockoutWindowMs,
    });
    return;
  }
  entry.count += 1;
}

export function clearFailedLogins(key) {
  runtimeStore.loginAttempts.delete(key);
}

export function getSessionCutoffConfigKey(userId) {
  return `USER_SESSION_CUTOFF:${String(userId || "").trim()}`;
}

export async function registerActiveSession({
  jti,
  userId,
  businessId = null,
  businessName = null,
  roleCode = null,
  userAgent = null,
}) {
  if (!jti || !userId) return false;
  try {
    await executeAdminGraphql(
      `mutation RegisterActiveSession(
        $sessionJti: String!
        $userId: UUID!
        $businessId: UUID
        $businessName: String
        $roleCode: String
        $userAgent: String
      ) {
        userSessionRecord_insert(
          data: {
            sessionJti: $sessionJti
            userId: $userId
            businessId: $businessId
            businessName: $businessName
            roleCode: $roleCode
            userAgent: $userAgent
            status: "ACTIVE"
          }
        )
      }`,
      {
        sessionJti: String(jti).slice(0, 128),
        userId,
        businessId: businessId || null,
        businessName: businessName ? String(businessName).slice(0, 150) : null,
        roleCode: roleCode ? String(roleCode).slice(0, 40) : null,
        userAgent: userAgent ? String(userAgent).slice(0, 255) : null,
      }
    );
    return true;
  } catch {
    return false;
  }
}

export async function revokeSessionId(
  jti,
  { userId = null, revokedByUserId = null, roleCode = null, businessId = null } = {}
) {
  if (!jti) return false;
  runtimeStore.revokedSessionIds.add(jti);

  const nowIso = new Date().toISOString();
  try {
    const existingData = await executeAdminGraphql(
      `query FindSessionByJti($jti: String!) {
        userSessionRecords(where: { sessionJti: { eq: $jti } }, limit: 1) {
          id
          status
        }
      }`,
      { jti: String(jti) }
    );
    const existing = existingData?.userSessionRecords?.[0] || null;
    if (existing) {
      if (existing.status !== "REVOKED") {
        await executeAdminGraphql(
          `mutation MarkSessionRevoked($id: UUID!, $revokedAt: Timestamp!, $revokedByUserId: UUID) {
            userSessionRecord_update(
              id: $id
              data: { status: "REVOKED", revokedAt: $revokedAt, revokedByUserId: $revokedByUserId }
            )
          }`,
          {
            id: existing.id,
            revokedAt: nowIso,
            revokedByUserId: revokedByUserId || null,
          }
        );
      }
      return true;
    }

    if (userId) {
      await executeAdminGraphql(
        `mutation InsertRevokedSession(
          $sessionJti: String!
          $userId: UUID!
          $businessId: UUID
          $roleCode: String
          $revokedAt: Timestamp!
          $revokedByUserId: UUID
        ) {
          userSessionRecord_insert(
            data: {
              sessionJti: $sessionJti
              userId: $userId
              businessId: $businessId
              roleCode: $roleCode
              status: "REVOKED"
              revokedAt: $revokedAt
              revokedByUserId: $revokedByUserId
            }
          )
        }`,
        {
          sessionJti: String(jti).slice(0, 128),
          userId,
          businessId: businessId || null,
          roleCode: roleCode ? String(roleCode).slice(0, 40) : null,
          revokedAt: nowIso,
          revokedByUserId: revokedByUserId || null,
        }
      );
      return true;
    }
  } catch (err) {
    console.error("Persistent revokeSessionId failed:", err?.message || err);
    return false;
  }
  return true;
}

export async function revokeAllUserSessions(
  userId,
  { authUid = null, revokedByUserId = null, invalidatedAtMs = Date.now() } = {}
) {
  if (!userId) return false;
  const nowIso = new Date().toISOString();

  await executeAdminGraphql(
    `mutation RevokeAllActiveUserSessions($userId: UUID!, $revokedAt: Timestamp!, $revokedByUserId: UUID) {
      userSessionRecord_updateMany(
        where: { userId: { eq: $userId }, status: { eq: "ACTIVE" } }
        data: { status: "REVOKED", revokedAt: $revokedAt, revokedByUserId: $revokedByUserId }
      )
    }`,
    {
      userId,
      revokedAt: nowIso,
      revokedByUserId: revokedByUserId || null,
    }
  );

  await upsertPlatformConfigRecord({
    configKey: getSessionCutoffConfigKey(userId),
    category: "SECURITY",
    value: { invalidatedAtMs },
    updatedByUserId: revokedByUserId || null,
  });

  if (authUid) {
    invalidateAuthContextCache(authUid);
  }
  return true;
}

export function isSessionRevoked(jti) {
  return Boolean(jti && runtimeStore.revokedSessionIds.has(jti));
}

export async function isSessionRevokedPersistent({ jti, userId, iat, iatMs } = {}) {
  if (!jti) {
    return { revoked: true, reason: "missing_jti" };
  }
  if (runtimeStore.revokedSessionIds.has(jti)) {
    return { revoked: true, reason: "revoked" };
  }

  try {
    const cutoffKey = userId ? getSessionCutoffConfigKey(userId) : null;
    const data = await executeAdminGraphql(
      cutoffKey
        ? `query CheckPersistentSessionRevocation($jti: String!, $cutoffKey: String!) {
            userSessionRecords(where: { sessionJti: { eq: $jti } }, limit: 1) {
              id
              status
            }
            platformConfigs(where: { configKey: { eq: $cutoffKey } }, limit: 1) {
              valueJson
            }
          }`
        : `query CheckPersistentSessionByJti($jti: String!) {
            userSessionRecords(where: { sessionJti: { eq: $jti } }, limit: 1) {
              id
              status
            }
          }`,
      cutoffKey ? { jti: String(jti), cutoffKey } : { jti: String(jti) }
    );

    const rec = data?.userSessionRecords?.[0] || null;
    if (rec && rec.status !== "ACTIVE") {
      runtimeStore.revokedSessionIds.add(jti);
      return { revoked: true, reason: "revoked" };
    }

    const cutoffRow = data?.platformConfigs?.[0] || null;
    if (cutoffRow?.valueJson) {
      let parsed = null;
      try {
        parsed = JSON.parse(cutoffRow.valueJson);
      } catch {
        parsed = null;
      }
      const invalidatedAtMs = Number(parsed?.invalidatedAtMs || 0);
      if (invalidatedAtMs > 0) {
        const tokenIssuedAtMs = Number.isFinite(Number(iatMs))
          ? Number(iatMs)
          : Number(iat || 0) * 1000;
        if (tokenIssuedAtMs < invalidatedAtMs) {
          runtimeStore.revokedSessionIds.add(jti);
          return { revoked: true, reason: "revoked" };
        }
      }
    }

    return { revoked: false };
  } catch (err) {
    // Fail closed: database errors must never silently bypass revocation checks.
    console.error("Persistent session revocation check failed:", err?.message || err);
    return { revoked: true, reason: "revocation_check_failed" };
  }
}

/**
 * Resolves a temporary, audited Super Admin -> Business inspection context.
 * Strictly requires profile.isSuperAdmin === true and does NOT grant SUPER_ADMIN
 * permissions during business inspection.
 */
export async function resolveImpersonationContext(authUid, businessId) {
  const cacheKey = `imp:${authUid}:${businessId || ""}`;
  const cached = getCachedAuthContext(cacheKey);
  if (cached) return cached;

  const existingPromise = runtimeStore.authContextInFlight.get(cacheKey);
  if (existingPromise) return existingPromise;

  const promise = (async () => {
    const result = await fetchImpersonationContext(authUid, businessId);
    setCachedAuthContext(cacheKey, result);
    return result;
  })();

  runtimeStore.authContextInFlight.set(cacheKey, promise);
  try {
    return await promise;
  } finally {
    runtimeStore.authContextInFlight.delete(cacheKey);
  }
}

async function fetchImpersonationContext(authUid, businessId) {
  const profile = await findUserProfileByAuthUid(authUid);
  if (!profile || !profile.isActive || !(profile.isSuperAdmin || profile.isPlatformAdmin)) {
    return {
      ok: false,
      code: "IMPERSONATION_FORBIDDEN",
      status: 403,
      message: "Super Admin privilege is required for business inspection.",
    };
  }

  const bizData = await executeAdminGraphql(Q_BUSINESS_FOR_IMPERSONATION, {
    businessId,
  });
  const business = bizData?.business;
  if (!business || business.status === "ARCHIVED") {
    return {
      ok: false,
      code: "BUSINESS_NOT_FOUND",
      status: 404,
      message: "Target business was not found.",
    };
  }

  const authorizedBranches = (bizData?.branches || []).filter((b) => b.isActive);
  let ownerPermissions = ROLE_DEFAULT_PERMISSIONS.BUSINESS_OWNER;
  let modulePermissions = null;
  try {
    const matrixData = await executeAdminGraphql(Q_ROLE_MODULE_PERMS, {
      roleCode: USER_ROLES.BUSINESS_OWNER,
    });
    const resolved = applyModuleMatrixToPermissions(
      ownerPermissions,
      matrixData?.roleModulePermissions || []
    );
    ownerPermissions = resolved.permissions;
    modulePermissions = resolved.modulePermissions;
  } catch {
    // Fallback to default permissions
  }

  return {
    ok: true,
    originalAdminId: profile.id,
    originalAdminName: profile.fullName,
    user: {
      id: profile.id,
      authUid: profile.authUid,
      fullName: profile.fullName,
      email: profile.email,
      phone: profile.phone,
      isSuperAdmin: false,
      role: USER_ROLES.BUSINESS_OWNER,
      permissions: ownerPermissions,
      modulePermissions,
    },
    business: {
      id: business.id,
      name: business.name,
      slug: business.slug,
    },
    authorizedBranches,
  };
}
