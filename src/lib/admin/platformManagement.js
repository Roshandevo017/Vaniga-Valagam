import { validateBooleans } from "@/lib/admin/inputValidation";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { ALLOWED_BUSINESS_TYPES } from "@/lib/auth/register";
import { invalidateAuthContextCache } from "@/lib/auth/store";
import { isValidUuid } from "@/lib/branch/service";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import {
  getPlatformBusinessDetail,
  recordPlatformAudit,
} from "@/lib/admin/service";
import { dispatchBusinessGovernanceNotifications } from "@/lib/admin/governanceNotifications";

const Q_PLATFORM_MANAGEMENT_BASE = `
  query GetPlatformManagementBase {
    businesses(limit: 500, orderBy: [{ createdAt: DESC }]) {
      id
      name
      slug
      businessType
      description
      logoUrl
      email
      phone
      addressLine1
      city
      state
      postalCode
      country
      timezone
      currency
      taxIdentifier
      gstRegistrationType
      operatingHours
      status
      statusReason
      isActive
      createdAt
      updatedAt
    }
    branches(limit: 500) {
      id
      businessId
      name
      code
      phone
      email
      addressLine1
      city
      state
      postalCode
      country
      timezone
      operatingHours
      gstRegistrationId
      isActive
      createdAt
      updatedAt
      business {
        id
        name
        slug
        businessType
        status
        isActive
      }
      gstRegistration {
        id
        gstin
        legalName
        registrationType
      }
    }
    businessMemberships(limit: 500, orderBy: [{ createdAt: DESC }]) {
      id
      businessId
      userId
      branchId
      status
      isActive
      createdAt
      user {
        id
        fullName
        email
        phone
        isActive
        lastLoginAt
      }
    }
    userRoles(limit: 500) {
      membershipId
      businessId
      userId
      role {
        id
        code
        name
      }
    }
    businessSubscriptions(limit: 500, orderBy: [{ createdAt: DESC }]) {
      id
      businessId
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
      updatedAt
    }
    subscriptionPlans(limit: 200) {
      id
      code
      name
      maxBranches
      maxEmployees
      maxCustomers
      isActive
    }
    gstRegistrations(limit: 500) {
      id
      businessId
      gstin
      legalName
      tradeName
      registrationType
      state
      isDefault
      isActive
    }
    onlineShops(limit: 500) {
      id
      businessId
      slug
      shopName
      isEnabled
      isPublished
      updatedAt
    }
  }
`;

const Q_PLATFORM_ACTIVITY_AND_CATALOG = `
  query GetPlatformActivityAndCatalog {
    products(limit: 500) {
      id
      businessId
      isActive
      isPublished
      createdAt
    }
    productCategories(limit: 500) {
      id
      businessId
      isActive
    }
    customers(limit: 500) {
      id
      businessId
      isActive
    }
    saleOrders(limit: 500, orderBy: [{ createdAt: DESC }]) {
      id
      businessId
      branchId
      status
      totalAmount
      soldAt
      createdAt
    }
    supportTickets(limit: 500, orderBy: [{ createdAt: DESC }]) {
      id
      businessId
      status
      priority
      createdAt
    }
    platformAuditLogs(limit: 500, orderBy: [{ createdAt: DESC }]) {
      id
      actorUserId
      action
      targetType
      targetId
      businessName
      reason
      result
      summary
      metadataJson
      createdAt
      actor {
        id
        fullName
        email
      }
    }
  }
`;

function slugifyCategory(name) {
  return String(name || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function parseJsonSafe(raw) {
  if (!raw || typeof raw !== "string") return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function normalizeLimit(val) {
  if (val === null || val === undefined) return null;
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0 || n >= 999999) return null;
  return n;
}

export function computeVerificationBucket(biz) {
  const st = String(biz?.status || (biz?.isActive ? "ACTIVE" : "SUSPENDED")).toUpperCase();
  if (st === "PENDING") return "PENDING";
  if (st === "REJECTED") return "REJECTED";
  if (st === "SUSPENDED") return "SUSPENDED";
  if (st === "BLOCKED") return "BLOCKED";
  if (st === "ARCHIVED") return "ARCHIVED";
  return "APPROVED";
}

export const VERIFICATION_ACTION_MAP = {
  APPROVE: { status: "ACTIVE", isActive: true, auditAction: "BUSINESS_APPROVED", requireReason: false },
  REACTIVATE: { status: "ACTIVE", isActive: true, auditAction: "BUSINESS_REACTIVATED", requireReason: false },
  REJECT: { status: "REJECTED", isActive: false, auditAction: "BUSINESS_REJECTED", requireReason: true },
  SUSPEND: { status: "SUSPENDED", isActive: false, auditAction: "BUSINESS_SUSPENDED", requireReason: true },
  BLOCK: { status: "BLOCKED", isActive: false, auditAction: "BUSINESS_BLOCKED", requireReason: true },
  MARK_PENDING: { status: "PENDING", isActive: false, auditAction: "BUSINESS_MARKED_PENDING", requireReason: false },
};

export const ALLOWED_VERIFICATION_TRANSITIONS = {
  PENDING: ["APPROVE", "REJECT", "SUSPEND", "BLOCK"],
  ACTIVE: ["SUSPEND", "BLOCK"],
  REJECTED: ["APPROVE", "MARK_PENDING", "BLOCK"],
  SUSPENDED: ["REACTIVATE", "BLOCK", "MARK_PENDING"],
  BLOCKED: ["REACTIVATE"],
  ARCHIVED: [],
};

export function validateVerificationTransition(currentStatusRaw, actionTypeRaw, expectedStatusRaw = null) {
  const currentStatus = String(currentStatusRaw || "ACTIVE").trim().toUpperCase();
  const actionType = String(actionTypeRaw || "").trim().toUpperCase();
  const rule = VERIFICATION_ACTION_MAP[actionType];

  if (!rule) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Action must be one of APPROVE, REJECT, SUSPEND, BLOCK, REACTIVATE, or MARK_PENDING.",
    };
  }

  if (expectedStatusRaw !== null && expectedStatusRaw !== undefined && String(expectedStatusRaw).trim() !== "") {
    const expectedStatus = String(expectedStatusRaw).trim().toUpperCase();
    const expectedBucket = computeVerificationBucket({ status: expectedStatus, isActive: expectedStatus === "ACTIVE" });
    const currentBucket = computeVerificationBucket({ status: currentStatus, isActive: currentStatus === "ACTIVE" });
    if (expectedStatus !== currentStatus && expectedBucket !== currentBucket) {
      return {
        ok: false,
        status: 409,
        code: "STALE_STATUS_CONFLICT",
        message: `Business status changed from ${expectedStatus} to ${currentStatus}. Refresh and review again.`,
      };
    }
  }

  if (currentStatus === rule.status) {
    return {
      ok: false,
      status: 409,
      code: "DUPLICATE_ACTION",
      message: `Business is already ${currentStatus}.`,
    };
  }

  const allowed = ALLOWED_VERIFICATION_TRANSITIONS[currentStatus] || [];
  if (!allowed.includes(actionType)) {
    return {
      ok: false,
      status: 409,
      code: "INVALID_TRANSITION",
      message: `Cannot perform ${actionType} when business status is ${currentStatus}.`,
    };
  }

  return { ok: true, rule, currentStatus, actionType };
}

function escapeCsvCell(value) {
  let str = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function formatVerificationsCsv(items = []) {
  const headers = [
    "Business Name",
    "Slug",
    "Owner Name",
    "Owner Email",
    "Status",
    "City",
    "State",
    "Business Type",
    "Plan",
    "Branches",
    "Has GSTIN",
    "Application Date",
  ];
  const rows = items.map((item) => [
    item.name,
    item.slug,
    item.ownerName,
    item.ownerEmail,
    item.verificationStatus,
    item.city || "",
    item.state || "",
    item.businessType || "",
    item.planCode || "FREE",
    item.branchCount ?? 0,
    item.hasGstin ? "Yes" : "No",
    item.createdAt ? String(item.createdAt).slice(0, 10) : "",
  ]);
  return [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((r) => r.map(escapeCsvCell).join(",")),
  ].join("\n");
}

const globalForVerifyLock = globalThis;
if (!globalForVerifyLock.__vvVerifyInFlight) {
  globalForVerifyLock.__vvVerifyInFlight = new Set();
}

function buildOwnerLookup(memberships = [], userRoles = []) {
  const roleMap = new Map();
  for (const ur of userRoles) {
    if (!roleMap.has(ur.membershipId)) roleMap.set(ur.membershipId, []);
    if (ur.role?.code) roleMap.get(ur.membershipId).push(ur.role.code);
  }

  const ownerByBiz = new Map();
  const memberCountByBiz = new Map();
  const memberCountByBranch = new Map();
  const latestLoginByBiz = new Map();

  for (const m of memberships) {
    const roles = roleMap.get(m.id) || [];
    if (m.isActive) {
      memberCountByBiz.set(m.businessId, (memberCountByBiz.get(m.businessId) || 0) + 1);
      if (m.branchId) {
        memberCountByBranch.set(m.branchId, (memberCountByBranch.get(m.branchId) || 0) + 1);
      }
    }
    if (roles.includes("BUSINESS_OWNER") && !ownerByBiz.has(m.businessId)) {
      ownerByBiz.set(m.businessId, m.user || null);
    }
    const loginAt = m.user?.lastLoginAt;
    if (loginAt) {
      const prev = latestLoginByBiz.get(m.businessId);
      if (!prev || String(loginAt) > String(prev)) {
        latestLoginByBiz.set(m.businessId, loginAt);
      }
    }
  }

  return { ownerByBiz, memberCountByBiz, memberCountByBranch, latestLoginByBiz };
}

function buildLatestSubMap(subscriptions = []) {
  const sorted = [...subscriptions].sort((a, b) =>
    String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
  );
  const subMap = new Map();
  for (const sub of sorted) {
    if (!subMap.has(sub.businessId)) {
      subMap.set(sub.businessId, sub);
    }
  }
  return subMap;
}

// ---------------------------------------------------------------------------
// 1. Business Verification & Approvals
// ---------------------------------------------------------------------------

export async function listBusinessVerifications({
  search = "",
  status = "ALL",
  city = "ALL",
  businessType = "ALL",
  planCode = "ALL",
  fromDate = "",
  toDate = "",
  page = 1,
  pageSize = 20,
  exportAll = false,
} = {}) {
  const fromIso = fromDate && /^\d{4}-\d{2}-\d{2}$/.test(fromDate) ? `${fromDate}T00:00:00.000Z` : null;
  const toIso = toDate && /^\d{4}-\d{2}-\d{2}$/.test(toDate) ? `${toDate}T23:59:59.999Z` : null;
  const fromMs = fromIso ? new Date(fromIso).getTime() : null;
  const toMs = toIso ? new Date(toIso).getTime() : null;

  const base = await executeAdminGraphql(Q_PLATFORM_MANAGEMENT_BASE, {});

  const rawBusinesses = (base?.businesses || []).filter(
    (b) => String(b.status || "").toUpperCase() !== "ARCHIVED"
  );
  const { ownerByBiz } = buildOwnerLookup(base?.businessMemberships, base?.userRoles);
  const subByBiz = buildLatestSubMap(base?.businessSubscriptions);

  const branchesByBiz = new Map();
  for (const br of base?.branches || []) {
    if (!branchesByBiz.has(br.businessId)) branchesByBiz.set(br.businessId, []);
    branchesByBiz.get(br.businessId).push(br);
  }

  const gstByBiz = new Map();
  for (const g of base?.gstRegistrations || []) {
    if (!gstByBiz.has(g.businessId)) gstByBiz.set(g.businessId, []);
    gstByBiz.get(g.businessId).push(g);
  }

  const allItems = rawBusinesses
    .map((b) => {
      const owner = ownerByBiz.get(b.id);
      const sub = subByBiz.get(b.id);
      const branches = branchesByBiz.get(b.id) || [];
      const gstRegs = gstByBiz.get(b.id) || [];
      const verificationBucket = computeVerificationBucket(b);

      return {
        id: b.id,
        name: b.name,
        slug: b.slug,
        businessType: b.businessType || "General Retail",
        email: b.email,
        phone: b.phone || "-",
        addressLine1: b.addressLine1 || "",
        city: b.city || "",
        state: b.state || "",
        postalCode: b.postalCode || "",
        country: b.country || "IN",
        taxIdentifier: b.taxIdentifier || null,
        gstRegistrationType: b.gstRegistrationType || "REGULAR",
        logoUrl: b.logoUrl || null,
        status: b.status || (b.isActive ? "ACTIVE" : "SUSPENDED"),
        verificationStatus: verificationBucket,
        statusReason: b.statusReason || null,
        isActive: Boolean(b.isActive),
        ownerId: owner?.id || null,
        ownerName: owner?.fullName || "-",
        ownerEmail: owner?.email || b.email,
        ownerPhone: owner?.phone || b.phone || "-",
        planCode: sub?.planCode || "FREE",
        subscriptionStatus: sub?.status || "ACTIVE",
        branchCount: branches.length,
        gstRegistrationsCount: gstRegs.length,
        gstRegistrations: gstRegs,
        hasGstin: Boolean(b.taxIdentifier || gstRegs.length > 0),
        hasCompleteAddress: Boolean(b.addressLine1 && b.city && b.state),
        createdAt: b.createdAt,
        updatedAt: b.updatedAt,
      };
    })
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));

  const counts = {
    total: allItems.length,
    pending: allItems.filter((i) => i.verificationStatus === "PENDING").length,
    approved: allItems.filter((i) => i.verificationStatus === "APPROVED").length,
    rejected: allItems.filter((i) => i.verificationStatus === "REJECTED").length,
    suspended: allItems.filter((i) => i.verificationStatus === "SUSPENDED").length,
    blocked: allItems.filter((i) => i.verificationStatus === "BLOCKED").length,
  };

  const filters = {
    cities: Array.from(new Set(allItems.map((i) => i.city).filter(Boolean))).sort(),
    businessTypes: Array.from(new Set(allItems.map((i) => i.businessType).filter(Boolean))).sort(),
    planCodes: Array.from(new Set(allItems.map((i) => i.planCode).filter(Boolean))).sort(),
  };

  let filtered = allItems;
  if (status && status !== "ALL") {
    const target = String(status).toUpperCase();
    filtered = filtered.filter((i) => i.verificationStatus === target);
  }
  if (city && city !== "ALL") {
    const targetCity = String(city).trim().toLowerCase();
    filtered = filtered.filter((i) => i.city.toLowerCase() === targetCity);
  }
  if (businessType && businessType !== "ALL") {
    const targetType = String(businessType).trim().toLowerCase();
    filtered = filtered.filter((i) => i.businessType.toLowerCase() === targetType);
  }
  if (planCode && planCode !== "ALL") {
    const targetPlan = String(planCode).trim().toUpperCase();
    filtered = filtered.filter((i) => String(i.planCode || "").toUpperCase() === targetPlan);
  }
  if (fromMs !== null) {
    filtered = filtered.filter((i) => i.createdAt && new Date(i.createdAt).getTime() >= fromMs);
  }
  if (toMs !== null) {
    filtered = filtered.filter((i) => i.createdAt && new Date(i.createdAt).getTime() <= toMs);
  }
  if (search.trim()) {
    const q = search.trim().toLowerCase();
    filtered = filtered.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        i.slug.toLowerCase().includes(q) ||
        i.email.toLowerCase().includes(q) ||
        i.ownerName.toLowerCase().includes(q) ||
        i.ownerEmail.toLowerCase().includes(q) ||
        (i.taxIdentifier && i.taxIdentifier.toLowerCase().includes(q)) ||
        (i.city && i.city.toLowerCase().includes(q))
    );
  }

  if (exportAll) {
    return {
      items: filtered,
      total: filtered.length,
      counts,
      filters,
    };
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safeSize = Math.min(100, Math.max(1, Number(pageSize) || 20));
  const start = (safePage - 1) * safeSize;

  return {
    items: filtered.slice(start, start + safeSize),
    total: filtered.length,
    page: safePage,
    pageSize: safeSize,
    counts,
    filters,
  };
}

export async function getBusinessVerificationDetail(businessId) {
  if (!isValidUuid(businessId)) return null;
  const detail = await getPlatformBusinessDetail(businessId);
  if (!detail) return null;

  const [extraData, auditData] = await Promise.all([
    executeAdminGraphql(
      `query GetVerificationExtras($businessId: UUID!) {
        gstRegistrations(where: { businessId: { eq: $businessId } }) {
          id gstin legalName tradeName registrationType state addressLine1 city postalCode isDefault isActive createdAt
        }
        onlineShops(where: { businessId: { eq: $businessId } }) {
          id slug shopName isEnabled isPublished createdAt updatedAt
        }
      }`,
      { businessId }
    ),
    executeAdminGraphql(
      `query GetBizVerificationAudits($targetId: UUID!) {
        platformAuditLogs(where: { targetId: { eq: $targetId } }) {
          id action targetType summary reason result metadataJson createdAt actor { id fullName email }
        }
      }`,
      { targetId: businessId }
    ),
  ]);

  const verificationHistory = (auditData?.platformAuditLogs || [])
    .filter((a) =>
      [
        "BUSINESS_APPROVED",
        "BUSINESS_REJECTED",
        "BUSINESS_SUSPENDED",
        "BUSINESS_REACTIVATED",
        "BUSINESS_ACTIVATED",
        "BUSINESS_BLOCKED",
        "BUSINESS_ARCHIVED",
        "BUSINESS_MARKED_PENDING",
        "BUSINESS_CREATED",
        "BUSINESS_UPDATED",
        "BUSINESS_EDITED",
      ].includes(a.action)
    )
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")))
    .map((a) => ({
      ...a,
      metadata: parseJsonSafe(a.metadataJson),
    }));

  const ownerMember = (detail.employees || []).find((m) =>
    (m.roles || []).includes("BUSINESS_OWNER")
  );
  let ownerSummary = null;
  if (ownerMember?.user?.id) {
    try {
      const ownerData = await executeAdminGraphql(
        `query GetOwnerBusinessesForReview($userId: UUID!) {
          businessMemberships(where: { userId: { eq: $userId } }) {
            id
            businessId
            isActive
            business {
              id
              name
              slug
              status
              isActive
              createdAt
            }
          }
          userRoles(where: { userId: { eq: $userId } }) {
            membershipId
            role { code }
          }
        }`,
        { userId: ownerMember.user.id }
      );
      const roleByMem = new Map();
      for (const ur of ownerData?.userRoles || []) {
        if (!roleByMem.has(ur.membershipId)) roleByMem.set(ur.membershipId, []);
        if (ur.role?.code) roleByMem.get(ur.membershipId).push(ur.role.code);
      }
      const ownerBizMemberships = (ownerData?.businessMemberships || []).filter(
        (m) => m.business && (roleByMem.get(m.id) || []).includes("BUSINESS_OWNER")
      );
      const branchCounts = new Map();
      await Promise.all(
        ownerBizMemberships.map(async (m) => {
          const brData = await executeAdminGraphql(
            `query CountOwnerBizBranches($businessId: UUID!) {
              branches(where: { businessId: { eq: $businessId } }) { id }
            }`,
            { businessId: m.business.id }
          ).catch(() => null);
          branchCounts.set(m.business.id, brData?.branches?.length ?? 0);
        })
      );
      ownerSummary = {
        id: ownerMember.user.id,
        fullName: ownerMember.user.fullName || "-",
        email: ownerMember.user.email || "-",
        phone: ownerMember.user.phone || null,
        isActive: Boolean(ownerMember.user.isActive),
        businesses: ownerBizMemberships
          .map((m) => ({
            id: m.business.id,
            name: m.business.name,
            slug: m.business.slug,
            status: m.business.status || (m.business.isActive ? "ACTIVE" : "SUSPENDED"),
            verificationStatus: computeVerificationBucket(m.business),
            isActive: Boolean(m.business.isActive),
            branchCount: branchCounts.get(m.business.id) ?? 0,
            isCurrent: m.business.id === businessId,
            createdAt: m.business.createdAt,
          }))
          .sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent) || String(b.createdAt || "").localeCompare(String(a.createdAt || ""))),
      };
    } catch (ownerErr) {
      console.error("getBusinessVerificationDetail ownerSummary error:", ownerErr?.message || ownerErr);
    }
  }

  return {
    ...detail,
    business: {
      ...detail.business,
      verificationStatus: computeVerificationBucket(detail.business),
    },
    gstRegistrations: extraData?.gstRegistrations || [],
    onlineShop: extraData?.onlineShops?.[0] || null,
    verificationHistory,
    ownerSummary,
  };
}

export async function reviewBusinessVerification(session, businessId, body) {
  if (!isValidUuid(businessId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid businessId." };
  }

  if (globalForVerifyLock.__vvVerifyInFlight.has(businessId)) {
    return {
      ok: false,
      status: 409,
      code: "CONCURRENT_REVIEW",
      message: "Another review action is already in progress for this business. Please try again.",
    };
  }

  globalForVerifyLock.__vvVerifyInFlight.add(businessId);
  try {
    const existing = await getPlatformBusinessDetail(businessId);
    if (!existing) {
      return { ok: false, status: 404, code: "NOT_FOUND", message: "Business not found." };
    }

    const actionType = String(body?.action || "").trim().toUpperCase();
    const expectedStatus = body?.expectedStatus !== undefined ? body.expectedStatus : null;
    const reason = body?.reason ? String(body.reason).trim().slice(0, 255) : "";
    const notes = body?.notes ? String(body.notes).trim().slice(0, 500) : "";

    const transition = validateVerificationTransition(
      existing.business.status,
      actionType,
      expectedStatus
    );
    if (!transition.ok) {
      return transition;
    }

    const { rule } = transition;
    if (rule.requireReason && !reason) {
      return {
        ok: false,
        status: 422,
        code: "VALIDATION_ERROR",
        message: `A reason is required to ${actionType.toLowerCase()} a business.`,
      };
    }

    const updatedAt = new Date().toISOString();
    await executeAdminGraphql(
      `mutation UpdateBusinessVerificationStatus(
        $id: UUID!
        $status: String!
        $statusReason: String
        $isActive: Boolean!
        $updatedAt: Timestamp!
      ) {
        business_update(
          id: $id
          data: {
            status: $status
            statusReason: $statusReason
            isActive: $isActive
            updatedAt: $updatedAt
          }
        )
      }`,
      {
        id: businessId,
        status: rule.status,
        statusReason: reason || null,
        isActive: rule.isActive,
        updatedAt,
      }
    );

    const changedFields = ["status", "isActive"];
    if (reason) changedFields.push("statusReason");

    await recordPlatformAudit({
      actorUserId: session.user.id,
      action: rule.auditAction,
      targetType: "BUSINESS_VERIFICATION",
      targetId: businessId,
      businessName: existing.business.name,
      reason: reason || null,
      result: "SUCCESS",
      summary: `${rule.auditAction.replace(/_/g, " ")} for "${existing.business.name}"`,
      metadata: {
        businessId,
        previousStatus: existing.business.status,
        newStatus: rule.status,
        changedFields,
        timestamp: updatedAt,
        notes: notes || null,
      },
      required: true,
    });

    // Dispatch independent IN_APP + EMAIL governance notifications with durable delivery tracking.
    // Delivery errors are durably logged and never silently swallowed; they do not roll back the DB decision.
    try {
      await dispatchBusinessGovernanceNotifications({
        businessId,
        businessName: existing.business.name,
        eventType: rule.auditAction,
        reason: reason || null,
        actorUserId: session.user.id,
        eventKeySuffix: updatedAt,
        invalidateAuth: true,
      });
    } catch (notifErr) {
      console.error("reviewBusinessVerification notification dispatch error:", notifErr?.message || notifErr);
    }

    return { ok: true, detail: await getBusinessVerificationDetail(businessId) };
  } finally {
    globalForVerifyLock.__vvVerifyInFlight.delete(businessId);
  }
}

// ---------------------------------------------------------------------------
// 2. Business Categories (Data Connect primary + local .storage fallback if schema not yet migrated)
// ---------------------------------------------------------------------------

const CATEGORY_STORE_PATH = path.join(process.cwd(), ".storage", "business-categories.json");

function isMissingCategorySchemaError(err) {
  const msg = String(err?.message || "");
  return (
    msg.includes("businessCategories") ||
    msg.includes("businessCategory") ||
    msg.includes("business_categories")
  );
}

function buildSeedCategoryObjects(businesses = []) {
  const uniqueNames = new Set(ALLOWED_BUSINESS_TYPES);
  for (const b of businesses || []) {
    if (b.businessType && String(b.businessType).trim()) {
      uniqueNames.add(String(b.businessType).trim());
    }
  }
  const now = new Date().toISOString();
  const seenSlugs = new Set();
  const seeded = [];
  for (const name of uniqueNames) {
    const slug = slugifyCategory(name);
    if (!slug || seenSlugs.has(slug)) continue;
    seenSlugs.add(slug);
    seeded.push({
      id: crypto.randomUUID(),
      name: name.slice(0, 80),
      slug,
      description: `Platform business category for ${name}`,
      icon: "Store",
      configJson: JSON.stringify({
        supportsPos: true,
        supportsOnlineShop: true,
        defaultTaxInclusive: false,
      }),
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
  }
  return seeded;
}

async function readFallbackCategories(businesses = []) {
  try {
    const raw = await fs.readFile(CATEGORY_STORE_PATH, "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // file doesn't exist yet; seed it below
  }
  const seeded = buildSeedCategoryObjects(businesses);
  await writeFallbackCategories(seeded);
  return seeded;
}

async function writeFallbackCategories(categories) {
  await fs.mkdir(path.dirname(CATEGORY_STORE_PATH), { recursive: true });
  await fs.writeFile(CATEGORY_STORE_PATH, JSON.stringify(categories, null, 2), "utf8");
}

async function ensureDefaultCategoriesExist(existingCategories, businesses) {
  if (Array.isArray(existingCategories) && existingCategories.length > 0) {
    return existingCategories;
  }

  const uniqueNames = new Set(ALLOWED_BUSINESS_TYPES);
  for (const b of businesses || []) {
    if (b.businessType && String(b.businessType).trim()) {
      uniqueNames.add(String(b.businessType).trim());
    }
  }

  const seenSlugs = new Set();
  for (const name of uniqueNames) {
    const slug = slugifyCategory(name);
    if (!slug || seenSlugs.has(slug)) continue;
    seenSlugs.add(slug);
    try {
      await executeAdminGraphql(
        `mutation SeedBusinessCategory(
          $name: String!
          $slug: String!
          $description: String
          $icon: String
          $configJson: String
        ) {
          businessCategory_insert(
            data: {
              name: $name
              slug: $slug
              description: $description
              icon: $icon
              configJson: $configJson
              isActive: true
            }
          )
        }`,
        {
          name: name.slice(0, 80),
          slug,
          description: `Platform business category for ${name}`,
          icon: "Store",
          configJson: JSON.stringify({ supportsPos: true, supportsOnlineShop: true, defaultTaxInclusive: false }),
        }
      );
    } catch {
      // ignore duplicate seed races
    }
  }

  const refreshed = await executeAdminGraphql(
    `query { businessCategories { id name slug description icon configJson isActive createdAt updatedAt } }`,
    {}
  );
  return refreshed?.businessCategories || [];
}

export async function listBusinessCategories({ search = "", status = "ALL" } = {}) {
  const bizData = await executeAdminGraphql(
    `query { businesses { id name businessType status isActive } }`,
    {}
  );
  const businesses = (bizData?.businesses || []).filter(
    (b) => String(b.status || "").toUpperCase() !== "ARCHIVED"
  );

  let rawCategories = [];
  try {
    const catData = await executeAdminGraphql(
      `query { businessCategories { id name slug description icon configJson isActive createdAt updatedAt } }`,
      {}
    );
    rawCategories = await ensureDefaultCategoriesExist(
      catData?.businessCategories || [],
      businesses
    );
  } catch (err) {
    if (!isMissingCategorySchemaError(err)) throw err;
    rawCategories = await readFallbackCategories(businesses);
  }

  const usageMap = new Map();
  for (const b of businesses) {
    const key = String(b.businessType || "").trim().toLowerCase();
    if (!key) continue;
    if (!usageMap.has(key)) usageMap.set(key, []);
    usageMap.get(key).push({ id: b.id, name: b.name, status: b.status });
  }

  let items = rawCategories
    .map((c) => {
      const matchedBusinesses = usageMap.get(String(c.name || "").trim().toLowerCase()) || [];
      return {
        ...c,
        config: parseJsonSafe(c.configJson),
        businessCount: matchedBusinesses.length,
        businessesPreview: matchedBusinesses.slice(0, 5),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const counts = {
    total: items.length,
    active: items.filter((c) => c.isActive).length,
    inactive: items.filter((c) => !c.isActive).length,
    inUse: items.filter((c) => c.businessCount > 0).length,
  };

  if (status === "ACTIVE") items = items.filter((c) => c.isActive);
  if (status === "INACTIVE") items = items.filter((c) => !c.isActive);
  if (search.trim()) {
    const q = search.trim().toLowerCase();
    items = items.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        (c.description && c.description.toLowerCase().includes(q))
    );
  }

  return { categories: items, counts };
}

export async function createBusinessCategory(session, body) {
  const invalid = validateBooleans(body, ["isActive"]);
  if (invalid) return invalid;
  const name = String(body?.name || "").trim();
  const description = body?.description ? String(body.description).trim().slice(0, 300) : null;
  const icon = body?.icon ? String(body.icon).trim().slice(0, 60) : "Store";
  const isActive = body?.isActive !== undefined ? Boolean(body.isActive) : true;
  const config = body?.config && typeof body.config === "object" ? body.config : {};

  if (!name || name.length < 2 || name.length > 80) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Category name must be between 2 and 80 characters.",
    };
  }

  const slug = slugifyCategory(body?.slug || name);
  if (!slug) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid category slug." };
  }

  try {
    const existing = await executeAdminGraphql(
      `query CheckExistingCategory { businessCategories { id name slug } }`,
      {}
    );
    const dup = (existing?.businessCategories || []).find(
      (c) => c.name.toLowerCase() === name.toLowerCase() || c.slug.toLowerCase() === slug.toLowerCase()
    );
    if (dup) {
      return {
        ok: false,
        status: 409,
        code: "CONFLICT",
        message: `Category "${dup.name}" already exists.`,
      };
    }

    await executeAdminGraphql(
      `mutation InsertBusinessCategory(
        $name: String!
        $slug: String!
        $description: String
        $icon: String
        $configJson: String
        $isActive: Boolean!
      ) {
        businessCategory_insert(
          data: {
            name: $name
            slug: $slug
            description: $description
            icon: $icon
            configJson: $configJson
            isActive: $isActive
          }
        )
      }`,
      {
        name,
        slug,
        description,
        icon,
        configJson: JSON.stringify(config),
        isActive,
      }
    );
  } catch (err) {
    if (!isMissingCategorySchemaError(err)) throw err;
    const list = await readFallbackCategories([]);
    const dup = list.find(
      (c) => c.name.toLowerCase() === name.toLowerCase() || c.slug.toLowerCase() === slug.toLowerCase()
    );
    if (dup) {
      return {
        ok: false,
        status: 409,
        code: "CONFLICT",
        message: `Category "${dup.name}" already exists.`,
      };
    }
    const now = new Date().toISOString();
    list.push({
      id: crypto.randomUUID(),
      name,
      slug,
      description,
      icon,
      configJson: JSON.stringify(config),
      isActive,
      createdAt: now,
      updatedAt: now,
    });
    await writeFallbackCategories(list);
  }

  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: "BUSINESS_CATEGORY_CREATED",
    targetType: "BUSINESS_CATEGORY",
    summary: `Created business category "${name}"`,
    metadata: { name, slug, isActive, icon },
  });

  return { ok: true, ...(await listBusinessCategories()) };
}

export async function updateBusinessCategory(session, categoryId, body) {
  const invalid = validateBooleans(body, ["isActive"]);
  if (invalid) return invalid;
  if (!isValidUuid(categoryId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid categoryId." };
  }

  let existing = null;
  let allCategories = [];
  let useFallback = false;

  try {
    const data = await executeAdminGraphql(
      `query GetCategory($id: UUID!) {
        businessCategory(id: $id) { id name slug description icon configJson isActive }
        businessCategories { id name slug }
      }`,
      { id: categoryId }
    );
    existing = data?.businessCategory;
    allCategories = data?.businessCategories || [];
  } catch (err) {
    if (!isMissingCategorySchemaError(err)) throw err;
    useFallback = true;
    allCategories = await readFallbackCategories([]);
    existing = allCategories.find((c) => c.id === categoryId) || null;
  }

  if (!existing) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Business category not found." };
  }

  const name = body?.name !== undefined ? String(body.name).trim() : existing.name;
  if (!name || name.length < 2 || name.length > 80) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Category name must be between 2 and 80 characters.",
    };
  }

  const dup = allCategories.find(
    (c) => c.id !== categoryId && c.name.toLowerCase() === name.toLowerCase()
  );
  if (dup) {
    return {
      ok: false,
      status: 409,
      code: "CONFLICT",
      message: `Another category named "${dup.name}" already exists.`,
    };
  }

  const description =
    body?.description !== undefined
      ? body.description
        ? String(body.description).trim().slice(0, 300)
        : null
      : existing.description;
  const icon = body?.icon !== undefined ? String(body.icon || "Store").trim().slice(0, 60) : existing.icon;
  const isActive = body?.isActive !== undefined ? Boolean(body.isActive) : existing.isActive;
  const configJson =
    body?.config !== undefined ? JSON.stringify(body.config || {}) : existing.configJson;

  if (useFallback) {
    const updatedList = allCategories.map((c) =>
      c.id === categoryId
        ? { ...c, name, description, icon, configJson, isActive, updatedAt: new Date().toISOString() }
        : c
    );
    await writeFallbackCategories(updatedList);
  } else {
    await executeAdminGraphql(
      `mutation UpdateBusinessCategory(
        $id: UUID!
        $name: String!
        $description: String
        $icon: String
        $configJson: String
        $isActive: Boolean!
        $updatedAt: Timestamp!
      ) {
        businessCategory_update(
          id: $id
          data: {
            name: $name
            description: $description
            icon: $icon
            configJson: $configJson
            isActive: $isActive
            updatedAt: $updatedAt
          }
        )
      }`,
      {
        id: categoryId,
        name,
        description,
        icon,
        configJson,
        isActive,
        updatedAt: new Date().toISOString(),
      }
    );
  }

  const action =
    body?.isActive !== undefined && Boolean(body.isActive) !== existing.isActive
      ? isActive
        ? "BUSINESS_CATEGORY_ACTIVATED"
        : "BUSINESS_CATEGORY_DEACTIVATED"
      : "BUSINESS_CATEGORY_UPDATED";

  await recordPlatformAudit({
    actorUserId: session.user.id,
    action,
    targetType: "BUSINESS_CATEGORY",
    targetId: categoryId,
    summary: `${action.replace(/_/g, " ")}: "${name}"`,
    metadata: { name, isActive },
  });

  return { ok: true, ...(await listBusinessCategories()) };
}

export async function deleteBusinessCategory(session, categoryId) {
  if (!isValidUuid(categoryId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid categoryId." };
  }

  const bizData = await executeAdminGraphql(
    `query CheckBusinessesForCategoryDelete { businesses { id name businessType status } }`,
    {}
  );

  let existing = null;
  let useFallback = false;
  try {
    const data = await executeAdminGraphql(
      `query CheckCategoryUsage($id: UUID!) {
        businessCategory(id: $id) { id name slug }
      }`,
      { id: categoryId }
    );
    existing = data?.businessCategory;
  } catch (err) {
    if (!isMissingCategorySchemaError(err)) throw err;
    useFallback = true;
    const all = await readFallbackCategories(bizData?.businesses || []);
    existing = all.find((c) => c.id === categoryId) || null;
  }

  if (!existing) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Business category not found." };
  }

  const usingBusinesses = (bizData?.businesses || []).filter(
    (b) =>
      String(b.status || "").toUpperCase() !== "ARCHIVED" &&
      String(b.businessType || "").trim().toLowerCase() === existing.name.toLowerCase()
  );

  if (usingBusinesses.length > 0) {
    return {
      ok: false,
      status: 409,
      code: "CATEGORY_IN_USE",
      message: `Cannot delete "${existing.name}" because it is assigned to ${usingBusinesses.length} business(es). Deactivate it instead.`,
    };
  }

  if (useFallback) {
    const all = await readFallbackCategories([]);
    await writeFallbackCategories(all.filter((c) => c.id !== categoryId));
  } else {
    await executeAdminGraphql(
      `mutation DeleteBusinessCategory($id: UUID!) {
        businessCategory_delete(id: $id)
      }`,
      { id: categoryId }
    );
  }

  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: "BUSINESS_CATEGORY_DELETED",
    targetType: "BUSINESS_CATEGORY",
    targetId: categoryId,
    summary: `Deleted unused business category "${existing.name}"`,
  });

  return { ok: true, ...(await listBusinessCategories()) };
}

// ---------------------------------------------------------------------------
// 3. Branch Management
// ---------------------------------------------------------------------------

export async function listPlatformBranches({
  search = "",
  businessId = "ALL",
  status = "ALL",
  location = "ALL",
  page = 1,
  pageSize = 20,
} = {}) {
  const base = await executeAdminGraphql(Q_PLATFORM_MANAGEMENT_BASE, {});
  const { memberCountByBranch } = buildOwnerLookup(base?.businessMemberships, base?.userRoles);

  const businesses = (base?.businesses || [])
    .filter((b) => String(b.status || "").toUpperCase() !== "ARCHIVED")
    .map((b) => ({ id: b.id, name: b.name, status: b.status }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const businessSet = new Set(businesses.map((b) => b.id));
  const rawBranches = (base?.branches || []).filter((br) => businessSet.has(br.businessId));

  const branchCountPerBiz = new Map();
  for (const br of rawBranches) {
    branchCountPerBiz.set(br.businessId, (branchCountPerBiz.get(br.businessId) || 0) + 1);
  }

  const allLocations = Array.from(
    new Set(rawBranches.map((br) => [br.city, br.state].filter(Boolean).join(", ")).filter(Boolean))
  ).sort();

  const allItems = rawBranches
    .map((br) => ({
      id: br.id,
      businessId: br.businessId,
      businessName: br.business?.name || "-",
      businessSlug: br.business?.slug || "",
      businessStatus: br.business?.status || "ACTIVE",
      name: br.name,
      code: br.code,
      phone: br.phone || "-",
      email: br.email || "-",
      addressLine1: br.addressLine1,
      city: br.city,
      state: br.state,
      postalCode: br.postalCode,
      country: br.country,
      timezone: br.timezone,
      operatingHours: br.operatingHours || "-",
      locationLabel: [br.city, br.state].filter(Boolean).join(", "),
      gstin: br.gstRegistration?.gstin || null,
      isActive: Boolean(br.isActive),
      operationalStatus: br.isActive ? "ACTIVE" : "INACTIVE",
      assignedEmployeesCount: memberCountByBranch.get(br.id) || 0,
      totalBusinessBranches: branchCountPerBiz.get(br.businessId) || 1,
      createdAt: br.createdAt,
      updatedAt: br.updatedAt,
    }))
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));

  const counts = {
    total: allItems.length,
    active: allItems.filter((i) => i.isActive).length,
    inactive: allItems.filter((i) => !i.isActive).length,
    businessesWithBranches: new Set(allItems.map((i) => i.businessId)).size,
  };

  let filtered = allItems;
  if (businessId && businessId !== "ALL") {
    filtered = filtered.filter((i) => i.businessId === businessId);
  }
  if (status === "ACTIVE") filtered = filtered.filter((i) => i.isActive);
  if (status === "INACTIVE") filtered = filtered.filter((i) => !i.isActive);
  if (location && location !== "ALL") {
    filtered = filtered.filter((i) => i.locationLabel === location);
  }
  if (search.trim()) {
    const q = search.trim().toLowerCase();
    filtered = filtered.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        i.code.toLowerCase().includes(q) ||
        i.businessName.toLowerCase().includes(q) ||
        i.city.toLowerCase().includes(q) ||
        i.state.toLowerCase().includes(q) ||
        (i.phone && i.phone.toLowerCase().includes(q))
    );
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safeSize = Math.min(100, Math.max(1, Number(pageSize) || 20));
  const start = (safePage - 1) * safeSize;

  return {
    branches: filtered.slice(start, start + safeSize),
    total: filtered.length,
    page: safePage,
    pageSize: safeSize,
    counts,
    businesses,
    locations: allLocations,
  };
}

export async function updatePlatformBranchStatus(session, branchId, body) {
  if (!isValidUuid(branchId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid branchId." };
  }
  if (typeof body?.isActive !== "boolean") {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "isActive boolean is required." };
  }

  const reason = body?.reason ? String(body.reason).trim().slice(0, 255) : "";
  if (!body.isActive && !reason) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "A reason is required when deactivating a branch.",
    };
  }

  const data = await executeAdminGraphql(
    `query GetBranchForAdmin($id: UUID!) {
      branch(id: $id) {
        id
        businessId
        name
        code
        isActive
        business { id name status isActive }
      }
    }`,
    { id: branchId }
  );

  const branch = data?.branch;
  if (!branch) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Branch not found." };
  }

  // Strict business-to-branch check: if businessId is supplied in body, verify ownership
  if (body?.businessId && body.businessId !== branch.businessId) {
    return {
      ok: false,
      status: 403,
      code: "TENANT_ISOLATION_VIOLATION",
      message: "Branch does not belong to the specified business.",
    };
  }

  if (!body.isActive) {
    const siblings = await executeAdminGraphql(
      `query GetSiblingBranches($businessId: UUID!) {
        branches(where: { businessId: { eq: $businessId }, isActive: { eq: true } }) { id }
      }`,
      { businessId: branch.businessId }
    );
    const activeCount = (siblings?.branches || []).length;
    if (activeCount <= 1 && branch.isActive) {
      return {
        ok: false,
        status: 409,
        code: "LAST_ACTIVE_BRANCH",
        message: "Cannot deactivate the last active branch of a business. Suspend the business instead.",
      };
    }
  }

  await executeAdminGraphql(
    `mutation AdminUpdateBranchStatus($id: UUID!, $isActive: Boolean!, $updatedAt: Timestamp!) {
      branch_update(id: $id, data: { isActive: $isActive, updatedAt: $updatedAt })
    }`,
    {
      id: branchId,
      isActive: body.isActive,
      updatedAt: new Date().toISOString(),
    }
  );

  const action = body.isActive ? "BRANCH_ACTIVATED" : "BRANCH_DEACTIVATED";
  await recordPlatformAudit({
    actorUserId: session.user.id,
    action,
    targetType: "BRANCH",
    targetId: branchId,
    businessName: branch.business?.name || null,
    reason: reason || null,
    summary: `${action.replace(/_/g, " ")} "${branch.name}" (${branch.code})`,
    metadata: { businessId: branch.businessId, branchCode: branch.code, isActive: body.isActive },
  });

  return { ok: true, isActive: body.isActive };
}

// ---------------------------------------------------------------------------
// 4. Tenant Management
// ---------------------------------------------------------------------------

export async function listPlatformTenants({
  search = "",
  status = "ALL",
  planCode = "ALL",
  page = 1,
  pageSize = 20,
} = {}) {
  const [base, catalogData] = await Promise.all([
    executeAdminGraphql(Q_PLATFORM_MANAGEMENT_BASE, {}),
    executeAdminGraphql(
      `query GetTenantUsageCounts {
        products { id businessId isActive }
        customers { id businessId isActive }
      }`,
      {}
    ),
  ]);

  const rawBusinesses = (base?.businesses || []).filter(
    (b) => String(b.status || "").toUpperCase() !== "ARCHIVED"
  );
  const { ownerByBiz, memberCountByBiz } = buildOwnerLookup(base?.businessMemberships, base?.userRoles);
  const subByBiz = buildLatestSubMap(base?.businessSubscriptions);
  const planMap = new Map((base?.subscriptionPlans || []).map((p) => [p.code, p]));

  const branchCountByBiz = new Map();
  for (const br of base?.branches || []) {
    branchCountByBiz.set(br.businessId, (branchCountByBiz.get(br.businessId) || 0) + 1);
  }
  const productCountByBiz = new Map();
  for (const p of catalogData?.products || []) {
    productCountByBiz.set(p.businessId, (productCountByBiz.get(p.businessId) || 0) + 1);
  }
  const customerCountByBiz = new Map();
  for (const c of catalogData?.customers || []) {
    customerCountByBiz.set(c.businessId, (customerCountByBiz.get(c.businessId) || 0) + 1);
  }
  const shopByBiz = new Map((base?.onlineShops || []).map((s) => [s.businessId, s]));

  const allTenants = rawBusinesses
    .map((b) => {
      const owner = ownerByBiz.get(b.id);
      const sub = subByBiz.get(b.id);
      const plan = planMap.get(sub?.planCode || "FREE");
      const shop = shopByBiz.get(b.id);
      const statusVal = b.status || (b.isActive ? "ACTIVE" : "SUSPENDED");

      return {
        tenantId: b.id,
        slug: b.slug,
        businessName: b.name,
        businessType: b.businessType || "General Retail",
        ownerName: owner?.fullName || "-",
        ownerEmail: owner?.email || b.email,
        ownerPhone: owner?.phone || b.phone || "-",
        registrationDate: b.createdAt,
        status: statusVal,
        statusReason: b.statusReason || null,
        isActive: Boolean(b.isActive),
        subscription: {
          planCode: sub?.planCode || "FREE",
          planName: plan?.name || sub?.planCode || "FREE",
          status: sub?.status || "ACTIVE",
          billingCycle: sub?.billingCycle || "MONTHLY",
          endsAt: sub?.endsAt || null,
          trialEndsAt: sub?.trialEndsAt || null,
        },
        usage: {
          branches: branchCountByBiz.get(b.id) || 0,
          maxBranches: normalizeLimit(sub?.maxBranches ?? plan?.maxBranches),
          users: memberCountByBiz.get(b.id) || 0,
          maxUsers: normalizeLimit(sub?.maxUsers ?? plan?.maxEmployees),
          customers: customerCountByBiz.get(b.id) || 0,
          maxCustomers: normalizeLimit(plan?.maxCustomers),
          products: productCountByBiz.get(b.id) || 0,
        },
        configuration: {
          currency: b.currency || "INR",
          timezone: b.timezone || "Asia/Kolkata",
          country: b.country || "IN",
          gstRegistrationType: b.gstRegistrationType || "REGULAR",
          hasGstin: Boolean(b.taxIdentifier),
          onlineShopEnabled: Boolean(shop?.isEnabled),
          onlineShopPublished: Boolean(shop?.isPublished),
        },
      };
    })
    .sort((a, b) => String(b.registrationDate || "").localeCompare(String(a.registrationDate || "")));

  const counts = {
    total: allTenants.length,
    active: allTenants.filter((t) => t.status === "ACTIVE").length,
    suspended: allTenants.filter((t) => t.status === "SUSPENDED" || t.status === "BLOCKED").length,
    pending: allTenants.filter((t) => t.status === "PENDING").length,
  };

  let filtered = allTenants;
  if (status && status !== "ALL") {
    filtered = filtered.filter((t) => t.status === String(status).toUpperCase());
  }
  if (planCode && planCode !== "ALL") {
    filtered = filtered.filter((t) => t.subscription.planCode === String(planCode).toUpperCase());
  }
  if (search.trim()) {
    const q = search.trim().toLowerCase();
    filtered = filtered.filter(
      (t) =>
        t.tenantId.toLowerCase().includes(q) ||
        t.businessName.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q) ||
        t.ownerName.toLowerCase().includes(q) ||
        t.ownerEmail.toLowerCase().includes(q)
    );
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safeSize = Math.min(100, Math.max(1, Number(pageSize) || 20));
  const start = (safePage - 1) * safeSize;

  return {
    tenants: filtered.slice(start, start + safeSize),
    total: filtered.length,
    page: safePage,
    pageSize: safeSize,
    counts,
    plans: Array.from(planMap.values()),
  };
}

// ---------------------------------------------------------------------------
// 5. Business Onboarding
// ---------------------------------------------------------------------------

export async function getPlatformOnboardingReport({
  search = "",
  status = "ALL",
} = {}) {
  const [base, catalogData] = await Promise.all([
    executeAdminGraphql(Q_PLATFORM_MANAGEMENT_BASE, {}),
    executeAdminGraphql(
      `query GetOnboardingCatalog {
        products { id businessId isActive }
        productCategories { id businessId isActive }
      }`,
      {}
    ),
  ]);

  const rawBusinesses = (base?.businesses || []).filter(
    (b) => String(b.status || "").toUpperCase() !== "ARCHIVED"
  );
  const { ownerByBiz, memberCountByBiz } = buildOwnerLookup(base?.businessMemberships, base?.userRoles);
  const subByBiz = buildLatestSubMap(base?.businessSubscriptions);

  const activeBranchesByBiz = new Map();
  for (const br of base?.branches || []) {
    if (br.isActive) {
      activeBranchesByBiz.set(br.businessId, (activeBranchesByBiz.get(br.businessId) || 0) + 1);
    }
  }
  const productsByBiz = new Map();
  for (const p of catalogData?.products || []) {
    productsByBiz.set(p.businessId, (productsByBiz.get(p.businessId) || 0) + 1);
  }
  const gstByBiz = new Map();
  for (const g of base?.gstRegistrations || []) {
    if (g.isActive) gstByBiz.set(g.businessId, (gstByBiz.get(g.businessId) || 0) + 1);
  }
  const shopByBiz = new Map((base?.onlineShops || []).map((s) => [s.businessId, s]));

  const allItems = rawBusinesses
    .map((b) => {
      const owner = ownerByBiz.get(b.id);
      const sub = subByBiz.get(b.id);
      const branchCount = activeBranchesByBiz.get(b.id) || 0;
      const productCount = productsByBiz.get(b.id) || 0;
      const memberCount = memberCountByBiz.get(b.id) || 0;
      const gstCount = gstByBiz.get(b.id) || 0;
      const shop = shopByBiz.get(b.id);

      const profileDone = Boolean(b.name && b.email && b.phone && b.addressLine1 && b.city && b.state);
      const branchDone = branchCount > 0;
      const productDone = productCount > 0;
      const subscriptionDone = Boolean(sub && ["ACTIVE", "TRIAL"].includes(sub.status));
      const complianceOrStoreDone = Boolean(b.taxIdentifier || gstCount > 0 || shop?.isEnabled);

      const steps = [
        {
          key: "PROFILE",
          label: "Business Profile",
          completed: profileDone,
          detail: profileDone ? "Contact & address complete" : "Missing phone or address fields",
        },
        {
          key: "BRANCH",
          label: "Branch Setup",
          completed: branchDone,
          detail: branchDone ? `${branchCount} active branch(es)` : "No active branch configured",
        },
        {
          key: "PRODUCT",
          label: "Product Catalog",
          completed: productDone,
          detail: productDone ? `${productCount} product(s) added` : "No products added yet",
        },
        {
          key: "SUBSCRIPTION",
          label: "Plan & Subscription",
          completed: subscriptionDone,
          detail: subscriptionDone ? `${sub.planCode} (${sub.status})` : "No active plan",
        },
        {
          key: "TAX_OR_STORE",
          label: "GST / Storefront",
          completed: complianceOrStoreDone,
          detail: complianceOrStoreDone ? "GSTIN or Online Shop configured" : "Pending GSTIN or Online Shop",
        },
      ];

      const completedCount = steps.filter((s) => s.completed).length;
      const completionPercentage = Math.round((completedCount / steps.length) * 100);
      const incompleteSteps = steps.filter((s) => !s.completed).map((s) => s.label);
      const onboardingStatus =
        completionPercentage === 100
          ? "COMPLETED"
          : completionPercentage >= 40
          ? "IN_PROGRESS"
          : "NOT_STARTED";

      return {
        businessId: b.id,
        businessName: b.name,
        slug: b.slug,
        ownerName: owner?.fullName || "-",
        ownerEmail: owner?.email || b.email,
        businessStatus: b.status || (b.isActive ? "ACTIVE" : "SUSPENDED"),
        createdAt: b.createdAt,
        memberCount,
        completedCount,
        totalSteps: steps.length,
        completionPercentage,
        onboardingStatus,
        incompleteSteps,
        steps,
      };
    })
    .sort((a, b) => a.completionPercentage - b.completionPercentage);

  const avgCompletion =
    allItems.length > 0
      ? Math.round(allItems.reduce((acc, i) => acc + i.completionPercentage, 0) / allItems.length)
      : 0;

  const stepBreakdown = ["PROFILE", "BRANCH", "PRODUCT", "SUBSCRIPTION", "TAX_OR_STORE"].map((key) => {
    const label = allItems[0]?.steps.find((s) => s.key === key)?.label || key;
    const completed = allItems.filter((i) => i.steps.find((s) => s.key === key)?.completed).length;
    return {
      key,
      label,
      completed,
      incomplete: allItems.length - completed,
      rate: allItems.length > 0 ? Math.round((completed / allItems.length) * 100) : 0,
    };
  });

  let filtered = allItems;
  if (status && status !== "ALL") {
    filtered = filtered.filter((i) => i.onboardingStatus === String(status).toUpperCase());
  }
  if (search.trim()) {
    const q = search.trim().toLowerCase();
    filtered = filtered.filter(
      (i) =>
        i.businessName.toLowerCase().includes(q) ||
        i.ownerName.toLowerCase().includes(q) ||
        i.ownerEmail.toLowerCase().includes(q)
    );
  }

  return {
    items: filtered,
    summary: {
      totalBusinesses: allItems.length,
      completed: allItems.filter((i) => i.onboardingStatus === "COMPLETED").length,
      inProgress: allItems.filter((i) => i.onboardingStatus === "IN_PROGRESS").length,
      notStarted: allItems.filter((i) => i.onboardingStatus === "NOT_STARTED").length,
      avgCompletionPercentage: avgCompletion,
    },
    stepBreakdown,
  };
}

// ---------------------------------------------------------------------------
// 6. Business Health Monitor
// ---------------------------------------------------------------------------

export async function getPlatformHealthMonitor({
  search = "",
  healthStatus = "ALL",
} = {}) {
  const [base, activityData] = await Promise.all([
    executeAdminGraphql(Q_PLATFORM_MANAGEMENT_BASE, {}),
    executeAdminGraphql(Q_PLATFORM_ACTIVITY_AND_CATALOG, {}),
  ]);

  const rawBusinesses = (base?.businesses || []).filter(
    (b) => String(b.status || "").toUpperCase() !== "ARCHIVED"
  );
  const { ownerByBiz, latestLoginByBiz } = buildOwnerLookup(base?.businessMemberships, base?.userRoles);
  const subByBiz = buildLatestSubMap(base?.businessSubscriptions);

  const activeBranchesByBiz = new Map();
  for (const br of base?.branches || []) {
    if (br.isActive) {
      activeBranchesByBiz.set(br.businessId, (activeBranchesByBiz.get(br.businessId) || 0) + 1);
    }
  }
  const productsByBiz = new Map();
  for (const p of activityData?.products || []) {
    if (p.isActive) productsByBiz.set(p.businessId, (productsByBiz.get(p.businessId) || 0) + 1);
  }

  const salesByBiz = new Map();
  const lastSaleByBiz = new Map();
  for (const s of activityData?.saleOrders || []) {
    salesByBiz.set(s.businessId, (salesByBiz.get(s.businessId) || 0) + 1);
    const ts = s.soldAt || s.createdAt;
    const prev = lastSaleByBiz.get(s.businessId);
    if (ts && (!prev || String(ts) > String(prev))) {
      lastSaleByBiz.set(s.businessId, ts);
    }
  }

  const openTicketsByBiz = new Map();
  for (const t of activityData?.supportTickets || []) {
    if (["OPEN", "IN_PROGRESS"].includes(String(t.status || "").toUpperCase())) {
      openTicketsByBiz.set(t.businessId, (openTicketsByBiz.get(t.businessId) || 0) + 1);
    }
  }

  const nowMs = Date.now();
  const allItems = rawBusinesses
    .map((b) => {
      const owner = ownerByBiz.get(b.id);
      const sub = subByBiz.get(b.id);
      const activeBranches = activeBranchesByBiz.get(b.id) || 0;
      const activeProducts = productsByBiz.get(b.id) || 0;
      const totalSales = salesByBiz.get(b.id) || 0;
      const openTickets = openTicketsByBiz.get(b.id) || 0;
      const lastSaleAt = lastSaleByBiz.get(b.id) || null;
      const lastLoginAt = latestLoginByBiz.get(b.id) || null;

      const candidates = [lastSaleAt, lastLoginAt, b.updatedAt, b.createdAt].filter(Boolean);
      const lastActivityAt = candidates.sort((x, y) => String(y).localeCompare(String(x)))[0] || null;
      const daysSinceActivity = lastActivityAt
        ? Math.max(0, Math.floor((nowMs - new Date(lastActivityAt).getTime()) / (1000 * 60 * 60 * 24)))
        : null;

      const bizStatus = String(b.status || (b.isActive ? "ACTIVE" : "SUSPENDED")).toUpperCase();
      const flags = [];
      if (bizStatus !== "ACTIVE") flags.push(`Business ${bizStatus.toLowerCase()}`);
      if (activeBranches === 0) flags.push("No active branches");
      if (activeProducts === 0) flags.push("No active products");
      if (sub && ["EXPIRED", "CANCELLED"].includes(String(sub.status || "").toUpperCase())) {
        flags.push(`Subscription ${sub.status.toLowerCase()}`);
      }
      if (daysSinceActivity !== null && daysSinceActivity >= 30) {
        flags.push(`No activity for ${daysSinceActivity}d`);
      }
      if (openTickets >= 3) flags.push(`${openTickets} open support tickets`);

      let computedHealth = "HEALTHY";
      if (bizStatus === "SUSPENDED" || bizStatus === "BLOCKED" || bizStatus === "REJECTED") {
        computedHealth = "CRITICAL";
      } else if (
        activeBranches === 0 ||
        (sub && ["EXPIRED", "CANCELLED"].includes(String(sub.status || "").toUpperCase()))
      ) {
        computedHealth = "AT_RISK";
      } else if (daysSinceActivity !== null && daysSinceActivity >= 30) {
        computedHealth = "INACTIVE";
      } else if (flags.length > 0) {
        computedHealth = "AT_RISK";
      }

      return {
        businessId: b.id,
        businessName: b.name,
        slug: b.slug,
        ownerName: owner?.fullName || "-",
        businessStatus: bizStatus,
        isOperational: bizStatus === "ACTIVE" && activeBranches > 0,
        healthStatus: computedHealth,
        lastActivityAt,
        lastSaleAt,
        lastLoginAt,
        daysSinceActivity,
        indicators: {
          activeBranches,
          activeProducts,
          totalSales,
          openTickets,
          subscriptionStatus: sub?.status || "NONE",
          planCode: sub?.planCode || "FREE",
        },
        flags,
      };
    })
    .sort((a, b) => {
      const order = { CRITICAL: 0, AT_RISK: 1, INACTIVE: 2, HEALTHY: 3 };
      return (order[a.healthStatus] ?? 9) - (order[b.healthStatus] ?? 9);
    });

  const summary = {
    totalBusinesses: allItems.length,
    activeBusinesses: allItems.filter((i) => i.businessStatus === "ACTIVE").length,
    inactiveBusinesses: allItems.filter((i) => i.businessStatus !== "ACTIVE" || i.healthStatus === "INACTIVE").length,
    healthy: allItems.filter((i) => i.healthStatus === "HEALTHY").length,
    atRisk: allItems.filter((i) => i.healthStatus === "AT_RISK").length,
    inactive: allItems.filter((i) => i.healthStatus === "INACTIVE").length,
    critical: allItems.filter((i) => i.healthStatus === "CRITICAL").length,
  };

  let filtered = allItems;
  if (healthStatus && healthStatus !== "ALL") {
    filtered = filtered.filter((i) => i.healthStatus === String(healthStatus).toUpperCase());
  }
  if (search.trim()) {
    const q = search.trim().toLowerCase();
    filtered = filtered.filter(
      (i) =>
        i.businessName.toLowerCase().includes(q) ||
        i.ownerName.toLowerCase().includes(q) ||
        i.flags.some((f) => f.toLowerCase().includes(q))
    );
  }

  return { items: filtered, summary };
}
