import { isValidUuid } from "@/lib/branch/service";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { computeVerificationBucket } from "@/lib/admin/platformManagement";

const GOVERNANCE_AUDIT_ACTIONS = new Set([
  "BUSINESS_CREATED",
  "BUSINESS_UPDATED",
  "BUSINESS_EDITED",
  "BUSINESS_APPROVED",
  "BUSINESS_REJECTED",
  "BUSINESS_SUSPENDED",
  "BUSINESS_REACTIVATED",
  "BUSINESS_ACTIVATED",
  "BUSINESS_BLOCKED",
  "BUSINESS_ARCHIVED",
  "BUSINESS_MARKED_PENDING",
]);

function normalizeStatus(biz) {
  return String(biz?.status || (biz?.isActive ? "ACTIVE" : "SUSPENDED"))
    .trim()
    .toUpperCase();
}

function getLatestSubscription(subscriptions = []) {
  if (!Array.isArray(subscriptions) || subscriptions.length === 0) return null;
  const sorted = [...subscriptions].sort((a, b) =>
    String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
  );
  const sub = sorted[0];
  return {
    id: sub.id || null,
    planCode: sub.planCode || null,
    billingCycle: sub.billingCycle || null,
    status: sub.status || null,
    maxBranches: sub.maxBranches ?? null,
    maxUsers: sub.maxUsers ?? null,
    startsAt: sub.startsAt || null,
    endsAt: sub.endsAt || null,
    trialEndsAt: sub.trialEndsAt || null,
    cancelledAt: sub.cancelledAt || null,
    createdAt: sub.createdAt || null,
  };
}

/**
 * Pure portfolio builder scoped strictly to BUSINESS_OWNER memberships.
 * Excludes customer-only and employee-only relationships.
 */
export function buildOwnerBusinessPortfolio({
  user,
  memberships = [],
  userRoles = [],
  branchesByBusiness = new Map(),
  subscriptionsByBusiness = new Map(),
  gstByBusiness = new Map(),
  auditsByBusiness = new Map(),
  search = "",
  status = "ALL",
  page = 1,
  pageSize = 20,
}) {
  if (!user) return null;

  const rolesByMembership = new Map();
  for (const ur of userRoles || []) {
    if (!ur?.membershipId) continue;
    if (!rolesByMembership.has(ur.membershipId)) {
      rolesByMembership.set(ur.membershipId, new Set());
    }
    if (ur.role?.code) {
      rolesByMembership.get(ur.membershipId).add(String(ur.role.code).toUpperCase());
    }
  }

  // Strictly include only memberships carrying BUSINESS_OWNER role.
  const seenBusinessIds = new Set();
  const ownedBusinesses = [];
  for (const m of memberships || []) {
    if (!m?.business?.id) continue;
    const roleSet = rolesByMembership.get(m.id);
    if (!roleSet || !roleSet.has("BUSINESS_OWNER")) continue;
    if (seenBusinessIds.has(m.business.id)) continue;
    seenBusinessIds.add(m.business.id);
    ownedBusinesses.push(m.business);
  }

  const allItems = ownedBusinesses
    .map((biz) => {
      const bizBranches = branchesByBusiness.get(biz.id) || [];
      const activeBranches = bizBranches.filter((br) => Boolean(br.isActive)).length;
      const inactiveBranches = bizBranches.length - activeBranches;

      const bizSubs = subscriptionsByBusiness.get(biz.id) || [];
      const subscription = getLatestSubscription(bizSubs);

      const bizGstRegs = gstByBusiness.get(biz.id) || [];
      const activeGstRegs = bizGstRegs.filter((g) => Boolean(g.isActive));
      const hasGst = Boolean(biz.taxIdentifier || bizGstRegs.length > 0);
      const gstStatus = !hasGst
        ? "NOT_REGISTERED"
        : activeGstRegs.length > 0
        ? "ACTIVE"
        : biz.taxIdentifier
        ? "TAX_ID_ONLY"
        : "INACTIVE";

      const bizAudits = (auditsByBusiness.get(biz.id) || [])
        .filter((a) => !a.action || GOVERNANCE_AUDIT_ACTIONS.has(a.action))
        .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")))
        .slice(0, 5)
        .map((a) => ({
          id: a.id,
          action: a.action,
          reason: a.reason || null,
          result: a.result || "SUCCESS",
          summary: a.summary || "",
          createdAt: a.createdAt || null,
          actor: a.actor
            ? {
                fullName: a.actor.fullName || null,
                email: a.actor.email || null,
              }
            : null,
        }));

      const rawStatus = normalizeStatus(biz);
      const verificationStatus = computeVerificationBucket(biz);

      return {
        id: biz.id,
        name: biz.name,
        slug: biz.slug,
        businessType: biz.businessType || null,
        email: biz.email || null,
        phone: biz.phone || null,
        city: biz.city || null,
        state: biz.state || null,
        status: rawStatus,
        verificationStatus,
        statusReason: biz.statusReason || null,
        isActive: Boolean(biz.isActive),
        createdAt: biz.createdAt || null,
        updatedAt: biz.updatedAt || null,
        branches: {
          total: bizBranches.length,
          active: activeBranches,
          inactive: inactiveBranches,
        },
        subscription,
        gst: {
          hasGst,
          status: gstStatus,
          primaryTaxIdentifier: biz.taxIdentifier || null,
          registrationType: biz.gstRegistrationType || null,
          registrationsCount: bizGstRegs.length,
          activeCount: activeGstRegs.length,
          registrations: bizGstRegs.map((g) => ({
            id: g.id,
            gstin: g.gstin,
            legalName: g.legalName,
            state: g.state,
            registrationType: g.registrationType,
            isDefault: Boolean(g.isDefault),
            isActive: Boolean(g.isActive),
          })),
        },
        recentAudits: bizAudits,
      };
    })
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));

  const summary = {
    totalBusinesses: allItems.length,
    pending: allItems.filter((i) => i.verificationStatus === "PENDING").length,
    approved: allItems.filter((i) => i.verificationStatus === "APPROVED").length,
    rejected: allItems.filter((i) => i.verificationStatus === "REJECTED").length,
    suspended: allItems.filter((i) => i.verificationStatus === "SUSPENDED").length,
    blocked: allItems.filter((i) => i.verificationStatus === "BLOCKED").length,
    archived: allItems.filter((i) => i.verificationStatus === "ARCHIVED").length,
    totalBranches: allItems.reduce((sum, i) => sum + i.branches.total, 0),
    activeBranches: allItems.reduce((sum, i) => sum + i.branches.active, 0),
    inactiveBranches: allItems.reduce((sum, i) => sum + i.branches.inactive, 0),
  };

  let filtered = allItems;
  if (status && String(status).toUpperCase() !== "ALL") {
    const target = String(status).trim().toUpperCase();
    filtered = filtered.filter(
      (i) => i.verificationStatus === target || i.status === target
    );
  }
  const q = String(search || "").trim().toLowerCase();
  if (q) {
    filtered = filtered.filter((i) =>
      [i.name, i.slug, i.city, i.state, i.businessType, i.gst.primaryTaxIdentifier]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safeSize = Math.min(100, Math.max(1, Number(pageSize) || 20));
  const start = (safePage - 1) * safeSize;

  return {
    owner: {
      id: user.id,
      fullName: user.fullName || "-",
      email: user.email || null,
      phone: user.phone || null,
      isActive: Boolean(user.isActive),
      isSuperAdmin: Boolean(user.isSuperAdmin || user.isPlatformAdmin),
      createdAt: user.createdAt || null,
      lastLoginAt: user.lastLoginAt || null,
    },
    summary,
    businesses: filtered.slice(start, start + safeSize),
    total: filtered.length,
    page: safePage,
    pageSize: safeSize,
  };
}

export async function getOwnerBusinessPortfolio(
  userId,
  { search = "", status = "ALL", page = 1, pageSize = 20 } = {}
) {
  if (!isValidUuid(userId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid userId." };
  }

  const ownerData = await executeAdminGraphql(
    `query GetOwnerPortfolioBase($userId: UUID!) {
      userProfile(id: $userId) {
        id
        fullName
        email
        phone
        isActive
        isSuperAdmin
        isPlatformAdmin
        createdAt
        lastLoginAt
      }
      businessMemberships(where: { userId: { eq: $userId } }) {
        id
        businessId
        status
        isActive
        createdAt
        business {
          id
          name
          slug
          businessType
          email
          phone
          city
          state
          taxIdentifier
          gstRegistrationType
          status
          statusReason
          isActive
          createdAt
          updatedAt
        }
      }
      userRoles(where: { userId: { eq: $userId } }) {
        membershipId
        businessId
        role {
          code
          name
        }
      }
    }`,
    { userId }
  );

  if (!ownerData?.userProfile) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Owner account not found." };
  }

  // Determine owned business IDs first so we only query related records for those businesses.
  const ownerRoleMemIds = new Set(
    (ownerData.userRoles || [])
      .filter((ur) => String(ur?.role?.code || "").toUpperCase() === "BUSINESS_OWNER")
      .map((ur) => ur.membershipId)
  );
  const ownedBusinessIds = Array.from(
    new Set(
      (ownerData.businessMemberships || [])
        .filter((m) => m?.business?.id && ownerRoleMemIds.has(m.id))
        .map((m) => m.business.id)
    )
  );

  const branchesByBusiness = new Map();
  const subscriptionsByBusiness = new Map();
  const gstByBusiness = new Map();
  const auditsByBusiness = new Map();

  await Promise.all(
    ownedBusinessIds.map(async (bizId) => {
      const bizData = await executeAdminGraphql(
        `query GetPortfolioBusinessDetails($businessId: UUID!) {
          branches(where: { businessId: { eq: $businessId } }) {
            id
            name
            code
            isActive
          }
          businessSubscriptions(where: { businessId: { eq: $businessId } }) {
            id
            planCode
            billingCycle
            status
            maxBranches
            maxUsers
            startsAt
            endsAt
            trialEndsAt
            cancelledAt
            createdAt
          }
          gstRegistrations(where: { businessId: { eq: $businessId } }) {
            id
            gstin
            legalName
            state
            registrationType
            isDefault
            isActive
          }
          platformAuditLogs(
            where: { targetId: { eq: $businessId } }
            orderBy: [{ createdAt: DESC }]
            limit: 10
          ) {
            id
            action
            reason
            result
            summary
            createdAt
            actor {
              fullName
              email
            }
          }
        }`,
        { businessId: bizId }
      );
      branchesByBusiness.set(bizId, bizData?.branches || []);
      subscriptionsByBusiness.set(bizId, bizData?.businessSubscriptions || []);
      gstByBusiness.set(bizId, bizData?.gstRegistrations || []);
      auditsByBusiness.set(bizId, bizData?.platformAuditLogs || []);
    })
  );

  const portfolio = buildOwnerBusinessPortfolio({
    user: ownerData.userProfile,
    memberships: ownerData.businessMemberships || [],
    userRoles: ownerData.userRoles || [],
    branchesByBusiness,
    subscriptionsByBusiness,
    gstByBusiness,
    auditsByBusiness,
    search,
    status,
    page,
    pageSize,
  });

  return { ok: true, portfolio };
}
