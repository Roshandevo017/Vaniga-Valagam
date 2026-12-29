import { invalidInput } from "@/lib/admin/inputValidation";
import crypto from "node:crypto";
import { PRICING_TIERS } from "@/data/landing";
import { isValidEmail, isValidPhone, normalizeEmail, normalizePhone } from "@/lib/auth/config";
import { PLAN_QUOTAS } from "@/lib/auth/register";
import {
  APP_MODULES,
  hasPermission,
  ROLE_DEFAULT_PERMISSIONS,
  ROLE_LABELS,
  USER_ROLES,
} from "@/lib/auth/rbac";
import { isValidUuid } from "@/lib/branch/service";
import { getAdminAuth } from "@/lib/firebase/admin";
import { sendFirebasePasswordReset } from "@/lib/firebase/authRest";
import { invalidateAuthContextCache, revokeAllUserSessions } from "@/lib/auth/store";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { calculateBillingSummary, calculateRecurringRevenueMetrics } from "@/lib/admin/billing";
import { sanitizeCustomerPhone } from "@/lib/shop/customer-identity";
import { normalizePlanFeatures } from "@/lib/subscription/service";
import {
  deletePlanCatalogMeta,
  getAuthoritativePlans,
  revalidatePlanConsumers,
  savePlanCatalogMeta,
} from "@/lib/subscription/planCatalogStore";
import {
  PLAN_BILLING_CYCLES,
  PLAN_CATEGORIES,
} from "@/lib/subscription/planCatalog";

export const BUSINESS_STATUSES = ["ACTIVE", "SUSPENDED", "BLOCKED", "ARCHIVED"];
export const SUBSCRIPTION_STATUSES = [
  "TRIAL",
  "ACTIVE",
  "PENDING",
  "EXPIRED",
  "CANCELLED",
];

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

const Q_PLATFORM_ALL = `
  query GetPlatformAllData {
    businesses(limit: 500, orderBy: [{ createdAt: DESC }]) {
      id
      name
      slug
      businessType
      email
      phone
      addressLine1
      city
      state
      postalCode
      country
      taxIdentifier
      logoUrl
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
      city
      isActive
    }
    userProfiles(limit: 500, orderBy: [{ createdAt: DESC }]) {
      id
      authUid
      fullName
      email
      phone
      isSuperAdmin
      isPlatformAdmin
      isActive
      lastLoginAt
      createdAt
    }
    businessMemberships(limit: 500, orderBy: [{ createdAt: DESC }]) {
      id
      businessId
      userId
      branchId
      status
      isActive
      createdAt
      business {
        id
        name
        slug
        status
        isActive
      }
      user {
        id
        fullName
        email
        phone
        isActive
        isSuperAdmin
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
    customers(limit: 500, orderBy: [{ createdAt: DESC }]) {
      id
      authUserId
      businessId
      fullName
      phone
      email
      segment
      loyaltyTier
      loyaltyPoints
      totalOrders
      totalSpent
      lastPurchaseAt
      isActive
      createdAt
      business {
        id
        name
        slug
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
      business {
        id
        name
        slug
        status
        isActive
      }
    }
    subscriptionPayments(limit: 500, orderBy: [{ createdAt: DESC }]) {
      id
      businessId
      subscriptionId
      actorUserId
      planCode
      billingCycle
      amount
      currency
      provider
      providerOrderId
      providerPaymentId
      status
      verifiedAt
      createdAt
      business {
        id
        name
      }
      actor {
        id
        fullName
        email
      }
    }
    subscriptionPlans(limit: 200) {
      id
      code
      name
      tagline
      price
      annualPrice
      validityDays
      maxBranches
      maxEmployees
      maxCustomers
      featuresJson
      isActive
      createdAt
      updatedAt
    }
    roleModulePermissions(limit: 500) {
      id
      roleCode
      roleName
      description
      isSystem
      moduleCode
      isVisible
      canView
      canCreate
      canEdit
      canDelete
      updatedAt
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

const Q_PLATFORM_BUSINESS_DETAIL = `
  query GetPlatformBusinessDetail($id: UUID!) {
    business(id: $id) {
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
      status
      statusReason
      isActive
      createdAt
      updatedAt
    }
    branches(where: { businessId: { eq: $id } }) {
      id
      name
      code
      addressLine1
      city
      state
      phone
      email
      isActive
      createdAt
    }
    businessSubscriptions(where: { businessId: { eq: $id } }) {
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
      updatedAt
    }
    subscriptionPayments(where: { businessId: { eq: $id } }) {
      id
      planCode
      billingCycle
      amount
      currency
      provider
      providerOrderId
      providerPaymentId
      status
      verifiedAt
      createdAt
      actor {
        fullName
        email
      }
    }
    customers(where: { businessId: { eq: $id } }) {
      id
      fullName
      phone
      email
      segment
      loyaltyPoints
      totalOrders
      totalSpent
      isActive
      createdAt
    }
    businessMemberships(where: { businessId: { eq: $id } }) {
      id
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
        isSuperAdmin
        lastLoginAt
      }
    }
    userRoles(where: { businessId: { eq: $id } }) {
      membershipId
      role {
        code
        name
      }
    }
  }
`;

const M_INSERT_PLATFORM_AUDIT = `
  mutation InsertPlatformAuditLog(
    $actorUserId: UUID
    $action: String!
    $targetType: String!
    $targetId: UUID
    $businessName: String
    $reason: String
    $result: String!
    $summary: String!
    $metadataJson: String
  ) {
    platformAuditLog_insert(
      data: {
        actorUserId: $actorUserId
        action: $action
        targetType: $targetType
        targetId: $targetId
        businessName: $businessName
        reason: $reason
        result: $result
        summary: $summary
        metadataJson: $metadataJson
      }
    )
  }
`;

const M_UPDATE_BUSINESS = `
  mutation AdminUpdateBusiness(
    $id: UUID!
    $name: String!
    $email: String!
    $phone: String
    $addressLine1: String
    $city: String
    $state: String
    $postalCode: String
    $taxIdentifier: String
    $logoUrl: String
    $status: String!
    $statusReason: String
    $isActive: Boolean!
    $updatedAt: Timestamp!
  ) {
    business_update(
      id: $id
      data: {
        name: $name
        email: $email
        phone: $phone
        addressLine1: $addressLine1
        city: $city
        state: $state
        postalCode: $postalCode
        taxIdentifier: $taxIdentifier
        logoUrl: $logoUrl
        status: $status
        statusReason: $statusReason
        isActive: $isActive
        updatedAt: $updatedAt
      }
    )
  }
`;

const M_INSERT_BUSINESS_FULL = `
  mutation AdminCreateBusinessFull(
    $businessId: UUID!
    $name: String!
    $slug: String!
    $email: String!
    $phone: String
    $addressLine1: String!
    $city: String!
    $state: String!
    $postalCode: String!
    $taxIdentifier: String
    $logoUrl: String
    $branchId: UUID!
    $branchCode: String!
    $userId: UUID!
    $authUid: String!
    $ownerName: String!
    $roleId: UUID!
    $membershipId: UUID!
    $planCode: String!
    $maxBranches: Int!
    $maxUsers: Int!
    $startsAt: Timestamp!
    $endsAt: Timestamp
    $trialEndsAt: Timestamp
    $subscriptionStatus: String!
    $businessType: String!
  ) @transaction {
    business_insert(
      data: {
        id: $businessId
        name: $name
        slug: $slug
        businessType: $businessType
        email: $email
        phone: $phone
        addressLine1: $addressLine1
        city: $city
        state: $state
        postalCode: $postalCode
        country: "IN"
        timezone: "Asia/Kolkata"
        currency: "INR"
        taxIdentifier: $taxIdentifier
        logoUrl: $logoUrl
        status: "ACTIVE"
        isActive: true
      }
    )
    branch_insert(
      data: {
        id: $branchId
        businessId: $businessId
        name: "Main Branch"
        code: $branchCode
        phone: $phone
        email: $email
        addressLine1: $addressLine1
        city: $city
        state: $state
        postalCode: $postalCode
        country: "IN"
        timezone: "Asia/Kolkata"
      }
    )
    userProfile_insert(
      data: {
        id: $userId
        authUid: $authUid
        email: $email
        phone: $phone
        fullName: $ownerName
        isSuperAdmin: false
        isPlatformAdmin: false
        isActive: true
      }
    )
    role_insert(
      data: {
        id: $roleId
        businessId: $businessId
        code: "BUSINESS_OWNER"
        name: "Business Owner"
        description: "Full tenant ownership across all branches"
        isSystem: false
      }
    )
    businessMembership_insert(
      data: {
        id: $membershipId
        businessId: $businessId
        userId: $userId
        branchId: $branchId
        status: "ACTIVE"
        isActive: true
      }
    )
    userRole_insert(
      data: {
        businessId: $businessId
        membershipId: $membershipId
        userId: $userId
        roleId: $roleId
        branchId: $branchId
      }
    )
    businessSubscription_insert(
      data: {
        businessId: $businessId
        planCode: $planCode
        billingCycle: "MONTHLY"
        status: $subscriptionStatus
        maxBranches: $maxBranches
        maxUsers: $maxUsers
        startsAt: $startsAt
        endsAt: $endsAt
        trialEndsAt: $trialEndsAt
      }
    )
  }
`;

export function assertSuperAdminSession(session) {
  if (!session?.authenticated) {
    return {
      ok: false,
      status: 401,
      code: "UNAUTHORIZED",
      message: "Authentication required.",
    };
  }
  if (session.impersonation?.active) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "Exit business inspection mode to access Super Admin controls.",
    };
  }
  if (
    !session.user?.isSuperAdmin ||
    session.user?.role !== USER_ROLES.SUPER_ADMIN ||
    !hasPermission(session.user?.permissions, "platform:manage")
  ) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "Super Admin authorization is required.",
    };
  }
  return { ok: true };
}

export function resolveBusinessAuditAction(previousStatus, nextStatus) {
  const prev = String(previousStatus || "").trim().toUpperCase();
  const next = String(nextStatus || "").trim().toUpperCase();
  if (!next || next === prev) return "BUSINESS_UPDATED";
  if (next === "ACTIVE") {
    return prev === "PENDING" ? "BUSINESS_APPROVED" : "BUSINESS_REACTIVATED";
  }
  if (next === "REJECTED") return "BUSINESS_REJECTED";
  if (next === "SUSPENDED") return "BUSINESS_SUSPENDED";
  if (next === "BLOCKED") return "BUSINESS_BLOCKED";
  if (next === "ARCHIVED") return "BUSINESS_ARCHIVED";
  if (next === "PENDING") return "BUSINESS_MARKED_PENDING";
  return "BUSINESS_UPDATED";
}

export async function recordPlatformAudit({
  actorUserId,
  action,
  targetType,
  targetId = null,
  businessName = null,
  reason = null,
  result = "SUCCESS",
  summary,
  metadata = null,
  required = false,
}) {
  const variables = {
    actorUserId: actorUserId || null,
    action: String(action).slice(0, 60),
    targetType: String(targetType).slice(0, 40),
    targetId: targetId || null,
    businessName: businessName ? String(businessName).slice(0, 150) : null,
    reason: reason ? String(reason).slice(0, 255) : null,
    result: String(result || "SUCCESS").slice(0, 20),
    summary: String(summary).slice(0, 255),
    metadataJson: metadata ? JSON.stringify(metadata) : null,
  };

  let lastErr = null;
  const maxAttempts = required ? 2 : 1;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await executeAdminGraphql(M_INSERT_PLATFORM_AUDIT, variables);
      return { ok: true };
    } catch (err) {
      lastErr = err;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 100));
      }
    }
  }

  console.error("recordPlatformAudit error:", {
    action: variables.action,
    targetType: variables.targetType,
    targetId: variables.targetId,
    required,
    message: lastErr?.message || String(lastErr),
  });
  if (required) {
    throw lastErr || new Error("Required governance audit record could not be persisted.");
  }
  return { ok: false, error: lastErr };
}

async function ensureDefaultPlansExist(existingPlans) {
  if (Array.isArray(existingPlans) && existingPlans.length > 0) {
    return existingPlans;
  }
  const tierMap = new Map(PRICING_TIERS.map((t) => [String(t.id).toUpperCase(), t]));
  for (const [code, quota] of Object.entries(PLAN_QUOTAS)) {
    const tier = tierMap.get(code) || {};
    await executeAdminGraphql(
      `
      mutation SeedDefaultPlan(
        $code: String!
        $name: String!
        $tagline: String
        $price: Float!
        $annualPrice: Float!
        $validityDays: Int!
        $maxBranches: Int!
        $maxEmployees: Int!
        $maxCustomers: Int!
        $featuresJson: String
      ) {
        subscriptionPlan_insert(
          data: {
            code: $code
            name: $name
            tagline: $tagline
            price: $price
            annualPrice: $annualPrice
            validityDays: $validityDays
            maxBranches: $maxBranches
            maxEmployees: $maxEmployees
            maxCustomers: $maxCustomers
            featuresJson: $featuresJson
            isActive: true
          }
        )
      }
      `,
      {
        code,
        name: tier.name || code,
        tagline: tier.tagline || "",
        price: Number(tier.monthlyPrice ?? 0),
        annualPrice: Number(tier.annualPrice ?? 0),
        validityDays: 30,
        maxBranches: quota.maxBranches,
        maxEmployees: quota.maxUsers,
        maxCustomers: code === "FREE" ? 500 : code === "BASIC" ? 5000 : 50000,
        featuresJson: JSON.stringify(tier.features || []),
      }
    );
  }
  const refreshed = await executeAdminGraphql(`query { subscriptionPlans { id code name tagline price annualPrice validityDays maxBranches maxEmployees maxCustomers featuresJson isActive createdAt updatedAt } }`, {});
  return refreshed?.subscriptionPlans || [];
}

const ADMIN_LIST_LIMIT = 5000;

const Q_PLATFORM_OVERVIEW = `
  query GetPlatformOverviewData {
    businesses(limit: ${ADMIN_LIST_LIMIT}) {
      id
      status
      isActive
      createdAt
    }
    branches(limit: ${ADMIN_LIST_LIMIT}) {
      id
    }
    userProfiles(limit: ${ADMIN_LIST_LIMIT}) {
      id
    }
    customers(limit: ${ADMIN_LIST_LIMIT}) {
      id
    }
    businessSubscriptions(limit: ${ADMIN_LIST_LIMIT}) {
      id
      businessId
      planCode
      billingCycle
      status
      endsAt
      trialEndsAt
      createdAt
    }
    subscriptionPayments(limit: ${ADMIN_LIST_LIMIT}) {
      id
      subscriptionId
      planCode
      billingCycle
      amount
      currency
      provider
      providerPaymentId
      status
      verifiedAt
      createdAt
    }
    billingInvoices(limit: ${ADMIN_LIST_LIMIT}) {
      id
      paymentId
      subtotalAmount
      taxAmount
      totalAmount
    }
    subscriptionRefunds(limit: ${ADMIN_LIST_LIMIT}) {
      id
      paymentId
      refundAmount
      status
      gatewayProvider
      processedAt
      createdAt
    }
    subscriptionPlans(limit: 200) {
      code
      price
      annualPrice
    }
    platformAuditLogs(orderBy: [{ createdAt: DESC }], limit: 10) {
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

function buildPlatformBusinessesQuery({ includeStatusEq, excludeArchived, includeDateStart, includeDateEnd }) {
  const varDefs = [];
  const bizWhere = [];

  if (excludeArchived) {
    bizWhere.push('status: { ne: "ARCHIVED" }');
  } else if (includeStatusEq) {
    varDefs.push("$status: String!");
    bizWhere.push("status: { eq: $status }");
  }

  const createdParts = [];
  if (includeDateStart) {
    varDefs.push("$createdFrom: Timestamp!");
    createdParts.push("ge: $createdFrom");
  }
  if (includeDateEnd) {
    varDefs.push("$createdTo: Timestamp!");
    createdParts.push("le: $createdTo");
  }
  if (createdParts.length > 0) {
    bizWhere.push(`createdAt: { ${createdParts.join(", ")} }`);
  }

  const whereClause = bizWhere.length > 0 ? `where: { ${bizWhere.join(", ")} }, ` : "";
  const sig = varDefs.length > 0 ? `(${varDefs.join(", ")})` : "";

  return `query GetPlatformBusinessesData${sig} {
    businesses(${whereClause}orderBy: [{ createdAt: DESC }], limit: ${ADMIN_LIST_LIMIT}) {
      id
      name
      slug
      businessType
      email
      phone
      addressLine1
      city
      state
      postalCode
      country
      taxIdentifier
      logoUrl
      status
      statusReason
      isActive
      createdAt
      updatedAt
    }
    allBusinessCities: businesses(limit: ${ADMIN_LIST_LIMIT}) {
      city
    }
    branches(limit: ${ADMIN_LIST_LIMIT}) {
      businessId
    }
    businessMemberships(limit: ${ADMIN_LIST_LIMIT}) {
      id
      businessId
      user {
        fullName
      }
    }
    userRoles(limit: ${ADMIN_LIST_LIMIT}) {
      membershipId
      role {
        code
      }
    }
    customers(limit: ${ADMIN_LIST_LIMIT}) {
      businessId
    }
    businessSubscriptions(orderBy: [{ createdAt: DESC }], limit: ${ADMIN_LIST_LIMIT}) {
      id
      businessId
      planCode
      status
      maxBranches
      startsAt
      endsAt
      trialEndsAt
      createdAt
    }
    subscriptionPlans(limit: 100) {
      id
      code
      name
      tagline
      price
      annualPrice
      validityDays
      maxBranches
      maxEmployees
      maxCustomers
      featuresJson
      isActive
      createdAt
      updatedAt
    }
  }`;
}

const Q_PLATFORM_SUBSCRIPTIONS = `
  query GetPlatformSubscriptionsData {
    businessSubscriptions(orderBy: [{ createdAt: DESC }], limit: ${ADMIN_LIST_LIMIT}) {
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
      business {
        id
        name
        slug
        status
        isActive
      }
    }
    subscriptionPayments(orderBy: [{ createdAt: DESC }], limit: ${ADMIN_LIST_LIMIT}) {
      id
      businessId
      subscriptionId
      actorUserId
      planCode
      billingCycle
      amount
      currency
      provider
      providerOrderId
      providerPaymentId
      status
      verifiedAt
      createdAt
      business {
        id
        name
      }
      actor {
        id
        fullName
        email
      }
    }
    subscriptionPlans(limit: 100) {
      id
      code
      name
      tagline
      price
      annualPrice
      validityDays
      maxBranches
      maxEmployees
      maxCustomers
      featuresJson
      isActive
      createdAt
      updatedAt
    }
  }
`;

export async function getPlatformOverview({ fromDate = "", toDate = "" } = {}) {
  const data = await executeAdminGraphql(Q_PLATFORM_OVERVIEW, {});
  const rawBusinesses = (data?.businesses || []).filter((b) => b.status !== "ARCHIVED");
  const businessById = new Map();
  for (const b of rawBusinesses) {
    if (!businessById.has(b.id)) businessById.set(b.id, b);
  }
  const businesses = Array.from(businessById.values());

  const subscriptions = data?.businessSubscriptions || [];
  const plans = data?.subscriptionPlans || [];
  const payments = data?.subscriptionPayments || [];
  const invoices = data?.billingInvoices || [];
  const refunds = data?.subscriptionRefunds || [];
  const users = data?.userProfiles || [];
  const branches = data?.branches || [];
  const customers = data?.customers || [];
  const auditLogs = (data?.platformAuditLogs || []).sort((a, b) =>
    String(b.createdAt).localeCompare(String(a.createdAt))
  );

  const planPriceMap = new Map(plans.map((p) => [String(p.code).toUpperCase(), Number(p.price ?? 0)]));
  const isPaidPlan = (planCode) => {
    const code = String(planCode || "").toUpperCase();
    if (!code || code === "FREE") return false;
    if (planPriceMap.has(code)) return planPriceMap.get(code) > 0;
    return true;
  };

  const nowMs = Date.now();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

  const isActivePaidSub = (sub) => {
    if (!sub || sub.status !== "ACTIVE") return false;
    if (!isPaidPlan(sub.planCode)) return false;
    if (sub.endsAt && new Date(sub.endsAt).getTime() < nowMs) return false;
    return true;
  };

  const isActiveTrialSub = (sub) => {
    if (!sub || sub.status !== "TRIAL") return false;
    const expStr = sub.trialEndsAt || sub.endsAt;
    if (expStr && new Date(expStr).getTime() < nowMs) return false;
    return true;
  };

  // Sort newest subscriptions first, scoped to non-archived distinct businesses
  const sortedSubs = [...subscriptions]
    .filter((s) => businessById.has(s.businessId))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

  const subCountByBiz = new Map();
  for (const sub of sortedSubs) {
    subCountByBiz.set(sub.businessId, (subCountByBiz.get(sub.businessId) || 0) + 1);
  }

  const activePaidBizIds = new Set();
  const activePaidSubByBiz = new Map();
  for (const sub of sortedSubs) {
    if (isActivePaidSub(sub) && !activePaidBizIds.has(sub.businessId)) {
      activePaidBizIds.add(sub.businessId);
      activePaidSubByBiz.set(sub.businessId, sub);
    }
  }

  // Trial Businesses must exclude businesses that already have an active paid subscription
  const activeTrialBizIds = new Set();
  const activeTrialSubByBiz = new Map();
  for (const sub of sortedSubs) {
    if (
      !activePaidBizIds.has(sub.businessId) &&
      isActiveTrialSub(sub) &&
      !activeTrialBizIds.has(sub.businessId)
    ) {
      activeTrialBizIds.add(sub.businessId);
      activeTrialSubByBiz.set(sub.businessId, sub);
    }
  }

  let expiredTrials = 0;
  let expiredSubscriptions = 0;
  let cancelledSubscriptions = 0;
  for (const sub of sortedSubs) {
    const expStr = sub.status === "TRIAL" ? (sub.trialEndsAt || sub.endsAt) : sub.endsAt;
    const isPastDue = Boolean(expStr && new Date(expStr).getTime() < nowMs);
    if (sub.status === "TRIAL" && isPastDue) expiredTrials++;
    else if (sub.status === "EXPIRED" || (sub.status === "ACTIVE" && isPastDue)) expiredSubscriptions++;
    else if (sub.status === "CANCELLED") cancelledSubscriptions++;
  }

  let renewalsCount = 0;
  for (const bizId of activePaidBizIds) {
    if ((subCountByBiz.get(bizId) || 0) > 1) renewalsCount++;
  }

  let activeBusinesses = 0;
  let suspendedBusinesses = 0;
  let blockedBusinesses = 0;

  for (const b of businesses) {
    const st = b.status || (b.isActive ? "ACTIVE" : "SUSPENDED");
    if (st === "SUSPENDED") suspendedBusinesses++;
    else if (st === "BLOCKED") blockedBusinesses++;
    else if (st === "ACTIVE" && b.isActive) activeBusinesses++;
  }

  const trialBusinesses = activeTrialBizIds.size;
  const activeSubscriptions = activePaidBizIds.size;

  // Synchronized with /admin/billing and /admin/revenue via shared calculateBillingSummary helper
  const billingSummary = calculateBillingSummary(payments, {
    fromDate,
    toDate,
    invoices,
    refunds,
  });
  const totalRevenue = billingSummary.totalCollectedRevenue;
  const failedPayments = billingSummary.failedCount;
  const { mrr, arr } = calculateRecurringRevenueMetrics(
    Array.from(activePaidSubByBiz.values()),
    plans,
    billingSummary.deduplicatedPayments
  );

  let expiringIn7Days = 0;
  const subDistMap = {};

  for (const sub of [...activePaidSubByBiz.values(), ...activeTrialSubByBiz.values()]) {
    subDistMap[sub.planCode] = (subDistMap[sub.planCode] || 0) + 1;
    const expStr = sub.endsAt || sub.trialEndsAt;
    if (expStr) {
      const expMs = new Date(expStr).getTime();
      if (expMs >= nowMs && expMs - nowMs <= sevenDaysMs) {
        expiringIn7Days++;
      }
    }
  }

  // Last 7 days registration trend (YYYY-MM-DD)
  const regMap = {};
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(nowMs - offset * 24 * 60 * 60 * 1000);
    regMap[d.toISOString().slice(0, 10)] = 0;
  }
  for (const b of businesses) {
    const day = String(b.createdAt).slice(0, 10);
    if (Object.prototype.hasOwnProperty.call(regMap, day)) {
      regMap[day] += 1;
    }
  }
  const registrationTrends = Object.entries(regMap).map(([date, count]) => ({
    date,
    count,
  }));

  const paymentSummaryMap = {};
  for (const p of billingSummary.deduplicatedPayments) {
    if (!paymentSummaryMap[p.status]) {
      paymentSummaryMap[p.status] = { status: p.status, count: 0, amount: 0 };
    }
    paymentSummaryMap[p.status].count += 1;
    paymentSummaryMap[p.status].amount += Number(p.amount || 0);
  }

  return {
    summary: {
      totalBusinesses: businesses.length,
      activeBusinesses,
      suspendedBusinesses,
      blockedBusinesses,
      trialBusinesses,
      totalUsers: users.length,
      totalCustomers: customers.length,
      totalBranches: branches.length,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      grossVerifiedRevenue: billingSummary.totalVerifiedRevenue,
      revenueExcludingGst: billingSummary.revenueExcludingGst,
      gstCollected: billingSummary.gstCollected,
      mrr,
      arr,
      activeSubscriptions,
      expiredTrials,
      expiredSubscriptions,
      cancelledSubscriptions,
      renewalsCount,
      expiringIn7Days,
      failedPayments,
      failedAmount: billingSummary.failedAmount,
      pendingPayments: billingSummary.pendingCount,
      pendingAmount: billingSummary.pendingAmount,
      refundedCount: billingSummary.refundedCount,
      refundedTotal: billingSummary.refundedTotal,
      simulatedCount: billingSummary.simulatedCount,
      simulatedAmount: billingSummary.simulatedAmount,
      freeVerifiedCount: billingSummary.freeVerifiedCount,
      currency: billingSummary.currency,
      dateRange: { fromDate: fromDate || null, toDate: toDate || null },
    },
    charts: {
      registrationTrends,
      statusDistribution: [
        { label: "Active", count: activeBusinesses },
        { label: "Suspended", count: suspendedBusinesses },
        { label: "Blocked", count: blockedBusinesses },
        { label: "Trial", count: trialBusinesses },
      ],
      subscriptionDistribution: Object.entries(subDistMap).map(([plan, count]) => ({
        plan,
        count,
      })),
      paymentSummary: Object.values(paymentSummaryMap),
    },
    recentActivity: auditLogs.slice(0, 10),
  };
}

export async function listPlatformBusinesses({
  search = "",
  status = "ALL",
  planCode = "ALL",
  city = "ALL",
  fromDate = "",
  toDate = "",
  page = 1,
  pageSize = 20,
} = {}) {
  const st = String(status || "ALL").trim().toUpperCase();
  const excludeArchived = st === "ALL";
  const includeStatusEq = st !== "ALL" && st !== "TRIAL";
  const fromIso = fromDate ? `${fromDate}T00:00:00.000Z` : null;
  const toIso = toDate ? `${toDate}T23:59:59.999Z` : null;

  const query = buildPlatformBusinessesQuery({
    includeStatusEq,
    excludeArchived,
    includeDateStart: Boolean(fromIso),
    includeDateEnd: Boolean(toIso),
  });
  const vars = {};
  if (includeStatusEq) vars.status = st;
  if (fromIso) vars.createdFrom = fromIso;
  if (toIso) vars.createdTo = toIso;

  const data = await executeAdminGraphql(query, vars);
  const businesses = data?.businesses || [];
  const subscriptions = data?.businessSubscriptions || [];
  const memberships = data?.businessMemberships || [];
  const userRoles = data?.userRoles || [];
  const branches = data?.branches || [];
  const customers = data?.customers || [];
  const plans = await ensureDefaultPlansExist(data?.subscriptionPlans || []);
  const planMap = new Map(plans.map((p) => [String(p.code).toUpperCase(), p]));

  const subByBiz = new Map();
  for (const sub of [...subscriptions].sort((a, b) =>
    String(b.createdAt).localeCompare(String(a.createdAt))
  )) {
    if (!subByBiz.has(sub.businessId)) subByBiz.set(sub.businessId, sub);
  }

  const ownerByBiz = new Map();
  const ownerMembershipIds = new Set(
    userRoles.filter((ur) => ur.role?.code === "BUSINESS_OWNER").map((ur) => ur.membershipId)
  );
  for (const m of memberships) {
    if (ownerMembershipIds.has(m.id) && m.user) {
      ownerByBiz.set(m.businessId, m.user.fullName);
    }
  }

  const branchCountByBiz = new Map();
  for (const br of branches) {
    branchCountByBiz.set(br.businessId, (branchCountByBiz.get(br.businessId) || 0) + 1);
  }

  const customerCountByBiz = new Map();
  for (const c of customers) {
    customerCountByBiz.set(c.businessId, (customerCountByBiz.get(c.businessId) || 0) + 1);
  }

  const normalizeLimit = (val) => {
    if (val === null || val === undefined) return null;
    const n = Number(val);
    if (!Number.isFinite(n) || n <= 0 || n >= 999999) return null;
    return n;
  };

  const citiesSet = new Set();
  for (const c of data?.allBusinessCities || businesses) {
    if (c?.city) citiesSet.add(c.city);
  }

  let rows = businesses.map((b) => {
    if (b.city) citiesSet.add(b.city);
    const sub = subByBiz.get(b.id) || null;
    const plan = sub ? planMap.get(String(sub.planCode).toUpperCase()) : null;
    const computedStatus = b.status || (b.isActive ? "ACTIVE" : "SUSPENDED");
    const rawBranchLimit = sub?.maxBranches ?? plan?.maxBranches ?? null;
    const rawCustomerLimit = plan?.maxCustomers ?? null;
    return {
      ...b,
      status: computedStatus,
      ownerName: ownerByBiz.get(b.id) || "-",
      branchCount: branchCountByBiz.get(b.id) || 0,
      customerCount: customerCountByBiz.get(b.id) || 0,
      branchLimit: normalizeLimit(rawBranchLimit),
      customerLimit: normalizeLimit(rawCustomerLimit),
      subscriptionId: sub?.id || null,
      currentPlan: sub?.planCode || "NONE",
      subscriptionStatus: sub?.status || "NONE",
      subscriptionStart: sub?.startsAt || sub?.createdAt || null,
      subscriptionExpiry: sub?.endsAt || null,
      trialEndsAt: sub?.trialEndsAt || null,
    };
  });

  const q = String(search || "").trim().toLowerCase();
  if (q) {
    rows = rows.filter((b) =>
      [b.name, b.ownerName, b.email, b.phone, b.city, b.slug]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }

  if (st !== "ALL") {
    if (st === "TRIAL") {
      rows = rows.filter((b) => b.subscriptionStatus === "TRIAL");
    } else {
      rows = rows.filter((b) => b.status === st);
    }
  } else {
    rows = rows.filter((b) => b.status !== "ARCHIVED");
  }

  const pCode = String(planCode || "ALL").trim().toUpperCase();
  if (pCode !== "ALL") {
    rows = rows.filter((b) => b.currentPlan === pCode);
  }

  if (city && city !== "ALL") {
    rows = rows.filter((b) => String(b.city || "").toLowerCase() === city.toLowerCase());
  }

  if (fromDate) {
    const fromMs = new Date(`${fromDate}T00:00:00.000Z`).getTime();
    rows = rows.filter((b) => new Date(b.createdAt).getTime() >= fromMs);
  }
  if (toDate) {
    const toMs = new Date(`${toDate}T23:59:59.999Z`).getTime();
    rows = rows.filter((b) => new Date(b.createdAt).getTime() <= toMs);
  }

  rows.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const total = rows.length;
  const pNum = Math.max(1, Number(page) || 1);
  const pSize = Math.max(1, Math.min(100, Number(pageSize) || 20));
  const paginated = rows.slice((pNum - 1) * pSize, pNum * pSize);

  return {
    businesses: paginated,
    allMatching: rows,
    total,
    page: pNum,
    pageSize: pSize,
    cities: Array.from(citiesSet).sort(),
    availablePlans: plans
      .filter((p) => p.isActive)
      .map((p) => ({
        ...p,
        features: (() => {
          try {
            return JSON.parse(p.featuresJson || "[]");
          } catch {
            return [];
          }
        })(),
      }))
      .sort((a, b) => Number(a.price) - Number(b.price)),
  };
}

export async function createPlatformBusiness(session, body) {
  const name = String(body?.name || "").trim();
  const ownerName = String(body?.ownerName || "").trim();
  const businessType = String(body?.businessType || "").trim() || "General Retail Store";
  if (businessType.length > 60) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Business type cannot exceed 60 characters." };
  }
  const email = normalizeEmail(body?.email);
  const phone = normalizePhone(body?.phone);
  const addressLine1 = String(body?.addressLine1 || "").trim();
  const city = String(body?.city || "").trim();
  const state = String(body?.state || "").trim();
  const postalCode = String(body?.postalCode || "").trim();
  const taxIdentifier = body?.taxIdentifier ? String(body.taxIdentifier).trim().toUpperCase() : null;
  const logoUrl = body?.logoUrl ? String(body.logoUrl).trim() : null;
  const planCode = String(body?.planCode || "BASIC").trim().toUpperCase();

  if (!name || !ownerName || !addressLine1 || !city || !state || !postalCode) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Business name, owner name, address, city, state, and PIN code are required.",
    };
  }
  if (!isValidEmail(email)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Valid email is required." };
  }
  if (!isValidPhone(phone)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Valid phone number is required." };
  }
  if (taxIdentifier && !GSTIN_REGEX.test(taxIdentifier)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid 15-character GSTIN format." };
  }

  // Prevent duplicates
  const existingData = await executeAdminGraphql(
    `query CheckDup($email: String!, $phone: String!) {
      businesses(where: { email: { eq: $email } }, limit: 1) { id }
      byEmail: userProfiles(where: { email: { eq: $email } }, limit: 1) { id }
      byPhone: userProfiles(where: { phone: { eq: $phone } }, limit: 1) { id }
    }`,
    { email, phone }
  );
  if (
    existingData?.businesses?.length ||
    existingData?.byEmail?.length ||
    existingData?.byPhone?.length
  ) {
    return {
      ok: false,
      status: 409,
      code: "DUPLICATE_RECORD",
      message: "A business or user with this email or phone already exists.",
    };
  }

  const adminAuth = getAdminAuth();
  const tempPassword = `${crypto.randomBytes(12).toString("hex")}!Aa1`;
  let fbUser;
  try {
    fbUser = await adminAuth.createUser({
      email,
      password: tempPassword,
      displayName: ownerName,
    });
  } catch (err) {
    return {
      ok: false,
      status: 422,
      code: "AUTH_ERROR",
      message: err?.message || "Unable to provision Firebase Authentication owner account.",
    };
  }

  const businessId = crypto.randomUUID();
  const branchId = crypto.randomUUID();
  const userId = crypto.randomUUID();
  const roleId = crypto.randomUUID();
  const membershipId = crypto.randomUUID();
  const slugBase = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "biz";
  const slug = `${slugBase}-${crypto.randomBytes(3).toString("hex")}`;
  const quota = Object.hasOwn(PLAN_QUOTAS, planCode) ? PLAN_QUOTAS[planCode] : PLAN_QUOTAS.BASIC;
  const now = new Date();
  const startsAt = now.toISOString();
  const calculatedExpiry = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();
  let endsAt = null;
  let trialEndsAt = null;
  if (quota.status === "TRIAL") {
    trialEndsAt = calculatedExpiry;
  } else {
    endsAt = calculatedExpiry;
  }

  try {
    await executeAdminGraphql(M_INSERT_BUSINESS_FULL, {
      subscriptionStatus: quota.status,
      businessType,
      businessId,
      name,
      slug,
      email,
      phone,
      addressLine1,
      city,
      state,
      postalCode,
      taxIdentifier,
      logoUrl,
      branchId,
      branchCode: "MAIN",
      userId,
      authUid: fbUser.uid,
      ownerName,
      roleId,
      membershipId,
      planCode: Object.hasOwn(PLAN_QUOTAS, planCode) ? planCode : "BASIC",
      maxBranches: quota.maxBranches,
      maxUsers: quota.maxUsers,
      startsAt,
      endsAt,
      trialEndsAt,
    });
  } catch (err) {
    await adminAuth.deleteUser(fbUser.uid).catch(() => null);
    throw err;
  }

  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: "BUSINESS_CREATED",
    targetType: "BUSINESS",
    targetId: businessId,
    businessName: name,
    summary: `Created business "${name}" with owner ${ownerName} (${email})`,
  });

  const detail = await getPlatformBusinessDetail(businessId);
  return { ok: true, detail };
}

export async function getPlatformBusinessDetail(businessId) {
  if (!isValidUuid(businessId)) return null;
  const data = await executeAdminGraphql(Q_PLATFORM_BUSINESS_DETAIL, { id: businessId });
  if (!data?.business) return null;

  const roleMap = new Map();
  for (const ur of data.userRoles || []) {
    if (!roleMap.has(ur.membershipId)) roleMap.set(ur.membershipId, []);
    if (ur.role?.code) roleMap.get(ur.membershipId).push(ur.role.code);
  }

  const members = (data.businessMemberships || []).map((m) => ({
    ...m,
    roles: roleMap.get(m.id) || [],
  }));

  const auditData = await executeAdminGraphql(
    `query GetBizAudits($targetId: UUID!) {
      platformAuditLogs(where: { targetId: { eq: $targetId } }) {
        id action summary reason result createdAt actor { fullName email }
      }
    }`,
    { targetId: businessId }
  );

  const sortedSubs = [...(data.businessSubscriptions || [])].sort((a, b) =>
    String(b.createdAt).localeCompare(String(a.createdAt))
  );
  const currentSub = sortedSubs[0] || null;
  const ownerMember = members.find((m) => m.roles.includes("BUSINESS_OWNER"));
  const plansData = await executeAdminGraphql(
    `query { subscriptionPlans { code maxBranches maxCustomers } }`,
    {}
  );
  const matchedPlan = (plansData?.subscriptionPlans || []).find(
    (p) => p.code === currentSub?.planCode
  );
  const normalizeLimit = (val) => {
    if (val === null || val === undefined) return null;
    const n = Number(val);
    if (!Number.isFinite(n) || n <= 0 || n >= 999999) return null;
    return n;
  };

  return {
    business: {
      ...data.business,
      ownerName: ownerMember?.user?.fullName || "-",
      status: data.business.status || (data.business.isActive ? "ACTIVE" : "SUSPENDED"),
    },
    branches: data.branches || [],
    employees: members,
    customers: data.customers || [],
    subscriptions: sortedSubs,
    payments: [...(data.subscriptionPayments || [])].sort((a, b) =>
      String(b.createdAt).localeCompare(String(a.createdAt))
    ),
    activityLogs: [...(auditData?.platformAuditLogs || [])].sort((a, b) =>
      String(b.createdAt).localeCompare(String(a.createdAt))
    ),
    usage: {
      branchesCount: (data.branches || []).length,
      maxBranches: normalizeLimit(currentSub?.maxBranches ?? matchedPlan?.maxBranches),
      customersCount: (data.customers || []).length,
      maxCustomers: normalizeLimit(matchedPlan?.maxCustomers),
      currentSubscription: currentSub,
    },
  };
}

export async function updatePlatformBusiness(session, businessId, body) {
  if (!isValidUuid(businessId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid businessId." };
  }
  const existing = await getPlatformBusinessDetail(businessId);
  if (!existing) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Business not found." };
  }

  const biz = existing.business;
  const nextStatus = body?.status
    ? String(body.status).trim().toUpperCase()
    : typeof body?.isActive === "boolean"
    ? body.isActive
      ? "ACTIVE"
      : "SUSPENDED"
    : biz.status;

  if (!BUSINESS_STATUSES.includes(nextStatus)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid business status." };
  }

  const reason = body?.reason ? String(body.reason).trim().slice(0, 255) : null;
  if (["SUSPENDED", "BLOCKED"].includes(nextStatus) && nextStatus !== biz.status && !reason) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "A reason is required when suspending or blocking a business.",
    };
  }

  const name = body?.name !== undefined ? String(body.name).trim() : biz.name;
  const email = body?.email !== undefined ? normalizeEmail(body.email) : biz.email;
  const phone = body?.phone !== undefined ? normalizePhone(body.phone) : biz.phone;
  const taxIdentifier =
    body?.taxIdentifier !== undefined
      ? body.taxIdentifier
        ? String(body.taxIdentifier).trim().toUpperCase()
        : null
      : biz.taxIdentifier;

  if (!name || !isValidEmail(email)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Valid business name and email are required." };
  }
  if (taxIdentifier && !GSTIN_REGEX.test(taxIdentifier)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid GSTIN format." };
  }

  const isActive = nextStatus === "ACTIVE";
  const nextAddressLine1 = body?.addressLine1 !== undefined ? String(body.addressLine1).trim() : biz.addressLine1;
  const nextCity = body?.city !== undefined ? String(body.city).trim() : biz.city;
  const nextState = body?.state !== undefined ? String(body.state).trim() : biz.state;
  const nextPostalCode = body?.postalCode !== undefined ? String(body.postalCode).trim() : biz.postalCode;
  const nextLogoUrl = body?.logoUrl !== undefined ? body.logoUrl || null : biz.logoUrl;
  const nextStatusReason = reason || biz.statusReason || null;
  const updatedAt = new Date().toISOString();

  await executeAdminGraphql(M_UPDATE_BUSINESS, {
    id: businessId,
    name,
    email,
    phone: phone || null,
    addressLine1: nextAddressLine1,
    city: nextCity,
    state: nextState,
    postalCode: nextPostalCode,
    taxIdentifier,
    logoUrl: nextLogoUrl,
    status: nextStatus,
    statusReason: nextStatusReason,
    isActive,
    updatedAt,
  });

  if (body?.planCode !== undefined || body?.subscriptionStatus !== undefined) {
    const subResult = await assignOrUpdateSubscription(session, {
      action: "ASSIGN_PLAN",
      businessId,
      planCode: body?.planCode || existing.subscription?.planCode || "FREE",
      status: body?.subscriptionStatus || existing.subscription?.status || "ACTIVE",
      billingCycle: body?.billingCycle || existing.subscription?.billingCycle || "MONTHLY",
    });
    if (!subResult.ok) {
      return subResult;
    }
  }

  const changedFields = [];
  if (name !== biz.name) changedFields.push("name");
  if (email !== biz.email) changedFields.push("email");
  if ((phone || null) !== (biz.phone || null)) changedFields.push("phone");
  if (nextAddressLine1 !== biz.addressLine1) changedFields.push("addressLine1");
  if (nextCity !== biz.city) changedFields.push("city");
  if (nextState !== biz.state) changedFields.push("state");
  if (nextPostalCode !== biz.postalCode) changedFields.push("postalCode");
  if ((taxIdentifier || null) !== (biz.taxIdentifier || null)) changedFields.push("taxIdentifier");
  if ((nextLogoUrl || null) !== (biz.logoUrl || null)) changedFields.push("logoUrl");
  if (nextStatus !== biz.status) changedFields.push("status", "isActive");
  if (nextStatusReason !== (biz.statusReason || null)) changedFields.push("statusReason");
  if (body?.planCode !== undefined) changedFields.push("planCode");
  if (body?.subscriptionStatus !== undefined) changedFields.push("subscriptionStatus");

  const statusChanged = nextStatus !== biz.status;
  const action = resolveBusinessAuditAction(biz.status, nextStatus);

  await recordPlatformAudit({
    actorUserId: session.user.id,
    action,
    targetType: "BUSINESS",
    targetId: businessId,
    businessName: name,
    reason,
    result: "SUCCESS",
    summary: `${action.replace(/_/g, " ")} for "${name}"`,
    metadata: {
      businessId,
      previousStatus: biz.status,
      newStatus: nextStatus,
      changedFields,
      timestamp: updatedAt,
    },
    required: statusChanged,
  });

  return { ok: true, detail: await getPlatformBusinessDetail(businessId) };
}

export async function archivePlatformBusiness(session, businessId, reason = null) {
  return updatePlatformBusiness(session, businessId, {
    status: "ARCHIVED",
    reason: reason || "Archived by Super Admin",
  });
}

// --- Plans & Subscriptions ---

function extractPlanMetaFromBody(body = {}, existingMeta = null) {
  const rawCategory = body?.category !== undefined ? String(body.category).trim().toUpperCase() : existingMeta?.category;
  const category = PLAN_CATEGORIES.includes(rawCategory) ? rawCategory : undefined;
  const isTrial = category === "TRIAL";

  let billingCycle = body?.billingCycle !== undefined ? String(body.billingCycle).trim().toUpperCase() : existingMeta?.billingCycle;
  if (billingCycle === "ANNUAL") billingCycle = "YEARLY";
  if (isTrial) billingCycle = "TRIAL";
  else if (!PLAN_BILLING_CYCLES.includes(billingCycle)) billingCycle = undefined;

  const meta = {};
  if (category) meta.category = category;
  if (billingCycle) meta.billingCycle = billingCycle;
  if (body?.headline !== undefined) meta.headline = String(body.headline || "").trim().slice(0, 140);
  if (body?.shortDescription !== undefined) meta.shortDescription = String(body.shortDescription || "").trim().slice(0, 255);
  if (body?.detailedDescription !== undefined) meta.detailedDescription = String(body.detailedDescription || "").trim().slice(0, 2000);
  if (body?.currency !== undefined) meta.currency = String(body.currency || "INR").trim().toUpperCase().slice(0, 3);
  if (body?.gstRate !== undefined && body.gstRate !== null && String(body.gstRate).trim() !== "") {
    const r = Number(body.gstRate);
    if (Number.isFinite(r) && r >= 0 && r <= 100) meta.gstRate = r;
  }
  if (body?.gstInclusive !== undefined) meta.gstInclusive = Boolean(body.gstInclusive);
  if (body?.sortOrder !== undefined && Number.isFinite(Number(body.sortOrder))) {
    meta.sortOrder = Number(body.sortOrder);
  }
  if (body?.isFeatured !== undefined) meta.isFeatured = Boolean(body.isFeatured);
  if (body?.showOnLanding !== undefined) meta.showOnLanding = Boolean(body.showOnLanding);
  if (body?.eligibilityRules !== undefined) meta.eligibilityRules = String(body.eligibilityRules || "").trim().slice(0, 500);

  if (body?.featureLimits && typeof body.featureLimits === "object") {
    const fl = {};
    for (const [k, v] of Object.entries(body.featureLimits)) {
      const n = Number(v);
      if (Number.isFinite(n) && n >= 0) fl[k] = Math.round(n);
    }
    meta.featureLimits = fl;
  }

  if (isTrial || (body?.trialConfig && typeof body.trialConfig === "object")) {
    const tc = body?.trialConfig || {};
    meta.trialConfig = {
      durationDays: Math.max(1, Number(tc.durationDays ?? body?.validityDays ?? 14)),
      paymentMethodRequired: Boolean(tc.paymentMethodRequired ?? false),
      autoConvertToPaid: Boolean(tc.autoConvertToPaid ?? false),
      expiryBehavior: String(tc.expiryBehavior || "LOCK_PAID_FEATURES").trim().toUpperCase(),
      eligibilityRules: String(tc.eligibilityRules || body?.eligibilityRules || "New businesses only (one trial per business)").trim().slice(0, 500),
    };
  } else if (category === "PAID") {
    meta.trialConfig = null;
  }

  return meta;
}

export async function listPlatformPlans() {
  const data = await executeAdminGraphql(
    `query { subscriptionPlans { id code name tagline price annualPrice validityDays maxBranches maxEmployees maxCustomers featuresJson isActive createdAt updatedAt } }`,
    {}
  );
  await ensureDefaultPlansExist(data?.subscriptionPlans || []);
  return getAuthoritativePlans({ includeInactive: true });
}

function invalidPlanLimits(body) {
  return ["validityDays", "maxBranches", "maxEmployees", "maxCustomers"].some((field) => {
    const value = body?.[field];
    return value !== undefined && (!Number.isInteger(value) || value < 1 || value > 2147483647);
  });
}

function invalidPlanPrices(body) {
  return ["price", "monthlyPrice", "annualPrice", "yearlyPrice"].some((key) => {
    const value = body?.[key];
    if (value === undefined) return false;
    return !["number", "string"].includes(typeof value) || !String(value).trim() ||
      !Number.isFinite(Number(value)) || Number(value) < 0;
  });
}

export async function createPlatformPlan(session, body) {
  const code = String(body?.code || body?.name || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_]+/g, "_");
  const name = String(body?.name || "").trim();
  const isTrial = String(body?.category || "").trim().toUpperCase() === "TRIAL";
  const price = isTrial ? 0 : Number(body?.price ?? body?.monthlyPrice ?? 0);
  const annualPrice = isTrial ? 0 : Number(body?.annualPrice ?? body?.yearlyPrice ?? price);
  const validityDays = Number(body?.trialConfig?.durationDays ?? body?.validityDays ?? (isTrial ? 14 : 30));
  const maxBranches = Number(body?.maxBranches ?? 1);
  const maxEmployees = Number(body?.maxEmployees ?? 2);
  const maxCustomers = Number(body?.maxCustomers ?? 500);

  if (!code || !name || invalidPlanPrices(body) || !Number.isInteger(validityDays) || validityDays < 1) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Valid plan name, code, price, and validity days are required." };
  }
  if (invalidPlanLimits(body)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Plan limits must be at least 1." };
  }

  const dup = await executeAdminGraphql(
    `query CheckPlanCode($code: String!) { subscriptionPlans(where: { code: { eq: $code } }, limit: 1) { id } }`,
    { code }
  );
  if (dup?.subscriptionPlans?.length) {
    return { ok: false, status: 409, code: "DUPLICATE_PLAN", message: `Plan code ${code} already exists.` };
  }

  const features = normalizePlanFeatures(body?.features);

  const res = await executeAdminGraphql(
    `mutation InsertPlan(
      $code: String! $name: String! $tagline: String $price: Float! $annualPrice: Float!
      $validityDays: Int! $maxBranches: Int! $maxEmployees: Int! $maxCustomers: Int! $featuresJson: String
      $isActive: Boolean!
    ) {
      subscriptionPlan_insert(data: {
        code: $code name: $name tagline: $tagline price: $price annualPrice: $annualPrice
        validityDays: $validityDays maxBranches: $maxBranches maxEmployees: $maxEmployees
        maxCustomers: $maxCustomers featuresJson: $featuresJson isActive: $isActive
      })
    }`,
    {
      code,
      name,
      tagline: body?.tagline ? String(body.tagline).trim() : "",
      price,
      annualPrice,
      validityDays,
      maxBranches,
      maxEmployees,
      maxCustomers,
      featuresJson: JSON.stringify(features),
      isActive: body?.isActive !== undefined ? Boolean(body.isActive) : true,
    }
  );

  const metaPatch = extractPlanMetaFromBody({
    ...body,
    category: isTrial ? "TRIAL" : body?.category || "PAID",
    billingCycle: isTrial ? "TRIAL" : body?.billingCycle || "MONTHLY",
    validityDays,
  });
  await savePlanCatalogMeta(code, metaPatch, session.user.id);

  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: "PLAN_CREATED",
    targetType: "PLAN",
    targetId: res?.subscriptionPlan_insert?.id || null,
    summary: `Created ${isTrial ? "trial " : ""}plan ${name} (${code}) at ₹${price}`,
    metadata: { code, category: metaPatch.category, billingCycle: metaPatch.billingCycle, price, annualPrice, validityDays, featuresCount: features.length },
  });

  revalidatePlanConsumers();
  return { ok: true, plans: await listPlatformPlans() };
}

export async function updatePlatformPlan(session, planId, body) {
  if (!isValidUuid(planId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid planId." };
  }
  const existingData = await executeAdminGraphql(
    `query GetPlan($id: UUID!) { subscriptionPlan(id: $id) { id code name tagline price annualPrice validityDays maxBranches maxEmployees maxCustomers featuresJson isActive } }`,
    { id: planId }
  );
  const existing = existingData?.subscriptionPlan;
  if (!existing) return { ok: false, status: 404, code: "NOT_FOUND", message: "Plan not found." };

  if (invalidPlanLimits(body)) {
    return invalidInput("Validity days and plan limits must be positive integers.");
  }
  if (invalidPlanPrices(body)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Prices must be non-negative numbers." };
  }
  const isTrial = String(body?.category || "").trim().toUpperCase() === "TRIAL";
  const price = isTrial ? 0 : Number(body?.price ?? body?.monthlyPrice ?? existing.price);
  const annualPrice = isTrial ? 0 : Number(body?.annualPrice ?? body?.yearlyPrice ?? existing.annualPrice);
  const priceChanged = price !== Number(existing.price) || annualPrice !== Number(existing.annualPrice);
  const features =
    body?.features !== undefined
      ? normalizePlanFeatures(body.features)
      : normalizePlanFeatures(existing.featuresJson || "[]");
  const validityDays = body?.trialConfig?.durationDays !== undefined
    ? Number(body.trialConfig.durationDays)
    : body?.validityDays !== undefined
      ? Number(body.validityDays)
      : existing.validityDays;

  await executeAdminGraphql(
    `mutation UpdatePlan(
      $id: UUID! $name: String! $tagline: String $price: Float! $annualPrice: Float!
      $validityDays: Int! $maxBranches: Int! $maxEmployees: Int! $maxCustomers: Int!
      $featuresJson: String $isActive: Boolean! $updatedAt: Timestamp!
    ) {
      subscriptionPlan_update(id: $id, data: {
        name: $name tagline: $tagline price: $price annualPrice: $annualPrice
        validityDays: $validityDays maxBranches: $maxBranches maxEmployees: $maxEmployees
        maxCustomers: $maxCustomers featuresJson: $featuresJson isActive: $isActive updatedAt: $updatedAt
      })
    }`,
    {
      id: planId,
      name: body?.name ? String(body.name).trim() : existing.name,
      tagline: body?.tagline !== undefined ? String(body.tagline).trim() : existing.tagline,
      price,
      annualPrice,
      validityDays,
      maxBranches: body?.maxBranches !== undefined ? Number(body.maxBranches) : existing.maxBranches,
      maxEmployees: body?.maxEmployees !== undefined ? Number(body.maxEmployees) : existing.maxEmployees,
      maxCustomers: body?.maxCustomers !== undefined ? Number(body.maxCustomers) : existing.maxCustomers,
      featuresJson: JSON.stringify(features),
      isActive: typeof body?.isActive === "boolean" ? body.isActive : existing.isActive,
      updatedAt: new Date().toISOString(),
    }
  );

  const metaPatch = extractPlanMetaFromBody({ ...body, validityDays });
  if (Object.keys(metaPatch).length > 0) {
    await savePlanCatalogMeta(existing.code, metaPatch, session.user.id);
  }

  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: priceChanged ? "PLAN_PRICE_CHANGED" : "PLAN_EDITED",
    targetType: "PLAN",
    targetId: planId,
    summary: `${priceChanged ? "Changed price" : "Updated plan"} for ${existing.name} (${existing.code})`,
    metadata: {
      code: existing.code,
      previousPrice: Number(existing.price),
      newPrice: price,
      previousAnnualPrice: Number(existing.annualPrice),
      newAnnualPrice: annualPrice,
    },
  });

  revalidatePlanConsumers();
  return { ok: true, plans: await listPlatformPlans() };
}

export async function archivePlatformPlan(session, planId, { isActive = false } = {}) {
  if (!isValidUuid(planId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid planId." };
  }
  const existingData = await executeAdminGraphql(
    `query GetPlanForArchive($id: UUID!) { subscriptionPlan(id: $id) { id code name isActive } }`,
    { id: planId }
  );
  const existing = existingData?.subscriptionPlan;
  if (!existing) return { ok: false, status: 404, code: "NOT_FOUND", message: "Plan not found." };

  const nextActive = Boolean(isActive);
  await executeAdminGraphql(
    `mutation SetPlanActive($id: UUID!, $isActive: Boolean!, $updatedAt: Timestamp!) {
      subscriptionPlan_update(id: $id, data: { isActive: $isActive, updatedAt: $updatedAt })
    }`,
    { id: planId, isActive: nextActive, updatedAt: new Date().toISOString() }
  );

  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: nextActive ? "PLAN_ACTIVATED" : "PLAN_ARCHIVED",
    targetType: "PLAN",
    targetId: planId,
    summary: `${nextActive ? "Activated" : "Archived"} plan ${existing.name} (${existing.code})`,
  });

  revalidatePlanConsumers();
  return { ok: true, archived: !nextActive, plans: await listPlatformPlans() };
}

export async function deleteOrArchivePlatformPlan(session, planId) {
  if (!isValidUuid(planId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid planId." };
  }
  const existingData = await executeAdminGraphql(
    `query GetPlan($id: UUID!) { subscriptionPlan(id: $id) { id code name } }`,
    { id: planId }
  );
  const existing = existingData?.subscriptionPlan;
  if (!existing) return { ok: false, status: 404, code: "NOT_FOUND", message: "Plan not found." };

  await executeAdminGraphql(`mutation DelPlan($id: UUID!) { subscriptionPlan_delete(id: $id) }`, { id: planId });
  await deletePlanCatalogMeta(existing.code, session.user.id).catch(() => null);
  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: "PLAN_DELETED",
    targetType: "PLAN",
    targetId: planId,
    summary: `Deleted plan ${existing.name} (${existing.code})`,
  });
  revalidatePlanConsumers();
  return { ok: true, deleted: true, archived: false, plans: await listPlatformPlans() };
}

export async function listPlatformSubscriptionsAndBilling({
  search = "",
  status = "ALL",
  planCode = "ALL",
} = {}) {
  const data = await executeAdminGraphql(Q_PLATFORM_SUBSCRIPTIONS, {});
  const plans = await ensureDefaultPlansExist(data?.subscriptionPlans || []);
  let subs = [...(data?.businessSubscriptions || [])].sort((a, b) =>
    String(b.createdAt).localeCompare(String(a.createdAt))
  );
  const payments = [...(data?.subscriptionPayments || [])].sort((a, b) =>
    String(b.createdAt).localeCompare(String(a.createdAt))
  );

  // Expiry alerts (from latest active/trial subscription per business)
  const latestByBiz = new Map();
  for (const s of subs) {
    if (!latestByBiz.has(s.businessId)) latestByBiz.set(s.businessId, s);
  }
  const nowMs = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const expiryAlerts = { expiringIn7Days: [], expiringIn3Days: [], expired: [] };

  for (const s of latestByBiz.values()) {
    const expStr = s.endsAt || s.trialEndsAt;
    if (!expStr) continue;
    const diff = new Date(expStr).getTime() - nowMs;
    if (s.status === "EXPIRED" || diff < 0) {
      expiryAlerts.expired.push(s);
    } else if (diff <= 3 * dayMs) {
      expiryAlerts.expiringIn3Days.push(s);
    } else if (diff <= 7 * dayMs) {
      expiryAlerts.expiringIn7Days.push(s);
    }
  }

  const q = String(search || "").trim().toLowerCase();
  if (q) {
    subs = subs.filter((s) =>
      [s.business?.name, s.planCode, s.status].filter(Boolean).some((v) => String(v).toLowerCase().includes(q))
    );
  }
  if (status !== "ALL") subs = subs.filter((s) => s.status === status);
  if (planCode !== "ALL") subs = subs.filter((s) => s.planCode === planCode);

  return {
    subscriptions: subs,
    payments,
    plans: plans.map((p) => ({
      ...p,
      features: (() => {
        try {
          return JSON.parse(p.featuresJson || "[]");
        } catch {
          return [];
        }
      })(),
    })),
    expiryAlerts,
  };
}

export async function assignOrUpdateSubscription(session, body) {
  const action = String(body?.action || "ASSIGN_PLAN").trim().toUpperCase();
  const now = new Date();
  const nowIso = now.toISOString();

  if (action === "EXTEND_TRIAL") {
    const subscriptionId = String(body?.subscriptionId || "").trim();
    const extendDays = body?.extendDays === undefined ? 7 : body.extendDays;
    if (!isValidUuid(subscriptionId) || !Number.isInteger(extendDays) || extendDays < 1) {
      return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Valid subscriptionId and positive extendDays are required." };
    }
    const existingData = await executeAdminGraphql(
      `query GetTrialSub($id: UUID!) { businessSubscription(id: $id) { id businessId planCode status endsAt trialEndsAt business { name } } }`,
      { id: subscriptionId }
    );
    const sub = existingData?.businessSubscription;
    if (!sub) return { ok: false, status: 404, code: "NOT_FOUND", message: "Subscription not found." };
    if (sub.status !== "TRIAL") {
      return {
        ok: false,
        status: 422,
        code: "TRIAL_NOT_ELIGIBLE",
        message: "Only businesses on a TRIAL subscription are eligible for a trial extension.",
      };
    }

    const previousExpiry = sub.trialEndsAt || sub.endsAt || null;
    const baseTime =
      previousExpiry && new Date(previousExpiry).getTime() > Date.now()
        ? new Date(previousExpiry).getTime()
        : Date.now();
    const newExpiry = new Date(baseTime + extendDays * 24 * 60 * 60 * 1000).toISOString();

    await executeAdminGraphql(
      `mutation ExtendTrialSub($id: UUID!, $trialEndsAt: Timestamp!, $updatedAt: Timestamp!) {
        businessSubscription_update(id: $id, data: { trialEndsAt: $trialEndsAt, updatedAt: $updatedAt })
      }`,
      { id: subscriptionId, trialEndsAt: newExpiry, updatedAt: nowIso }
    );

    await recordPlatformAudit({
      actorUserId: session.user.id,
      action: "TRIAL_EXTENDED",
      targetType: "SUBSCRIPTION",
      targetId: subscriptionId,
      businessName: sub.business?.name || null,
      summary: `Extended trial by ${extendDays} days for "${sub.business?.name || sub.businessId}"`,
      metadata: {
        extensionDays: extendDays,
        previousExpiry,
        newExpiry,
        extendedAt: nowIso,
      },
    });
    return { ok: true, previousExpiry, newExpiry };
  }

  if (action === "EXTEND_EXPIRY") {
    const subscriptionId = String(body?.subscriptionId || "").trim();
    const extendDays = Number(body?.extendDays || 30);
    if (!isValidUuid(subscriptionId) || !Number.isInteger(extendDays) || extendDays < 1) {
      return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Valid subscriptionId and positive extendDays are required." };
    }
    const existingData = await executeAdminGraphql(
      `query GetSub($id: UUID!) { businessSubscription(id: $id) { id businessId planCode endsAt business { name } } }`,
      { id: subscriptionId }
    );
    const sub = existingData?.businessSubscription;
    if (!sub) return { ok: false, status: 404, code: "NOT_FOUND", message: "Subscription not found." };

    const baseTime = sub.endsAt && new Date(sub.endsAt).getTime() > Date.now()
      ? new Date(sub.endsAt).getTime()
      : Date.now();
    const newEndsAt = new Date(baseTime + extendDays * 24 * 60 * 60 * 1000).toISOString();

    await executeAdminGraphql(
      `mutation ExtendSub($id: UUID!, $endsAt: Timestamp!, $updatedAt: Timestamp!) {
        businessSubscription_update(id: $id, data: { endsAt: $endsAt, status: "ACTIVE", updatedAt: $updatedAt })
      }`,
      { id: subscriptionId, endsAt: newEndsAt, updatedAt: nowIso }
    );

    await recordPlatformAudit({
      actorUserId: session.user.id,
      action: "SUBSCRIPTION_EXPIRY_EXTENDED",
      targetType: "SUBSCRIPTION",
      targetId: subscriptionId,
      businessName: sub.business?.name || null,
      summary: `Extended ${sub.planCode} expiry by ${extendDays} days for "${sub.business?.name || sub.businessId}"`,
    });
    return { ok: true };
  }

  // ASSIGN_PLAN (maintains historical records by marking previous ACTIVE/TRIAL as EXPIRED and inserting new row)
  const businessId = String(body?.businessId || "").trim();
  const planCode = String(body?.planCode || "").trim().toUpperCase();
  const status = String(body?.status || "ACTIVE").trim().toUpperCase();
  const billingCycle = String(body?.billingCycle || "MONTHLY").trim().toUpperCase();

  if (!isValidUuid(businessId) || !planCode || !SUBSCRIPTION_STATUSES.includes(status)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Valid businessId, planCode, and status are required." };
  }

  const bizRes = await executeAdminGraphql(
    `query BizAndSubs($businessId: UUID!, $planCode: String!) {
      business(id: $businessId) { id name }
      businessSubscriptions(where: { businessId: { eq: $businessId } }) { id status }
      subscriptionPlans(where: { code: { eq: $planCode } }, limit: 1) { code validityDays maxBranches maxEmployees }
    }`,
    { businessId, planCode }
  );
  if (!bizRes?.business) return { ok: false, status: 404, code: "NOT_FOUND", message: "Business not found." };

  const plan = bizRes?.subscriptionPlans?.[0];
  const quota = PLAN_QUOTAS[planCode] || { maxBranches: 3, maxUsers: 10 };
  const maxBranches = Number(body?.maxBranches ?? plan?.maxBranches ?? quota.maxBranches);
  const maxUsers = Number(body?.maxUsers ?? plan?.maxEmployees ?? quota.maxUsers);
  const validityDays = Number(body?.validityDays ?? plan?.validityDays ?? 30);

  for (const prev of bizRes.businessSubscriptions || []) {
    if (prev.status === "ACTIVE" || prev.status === "TRIAL") {
      await executeAdminGraphql(
        `mutation ExpireOldSub($id: UUID!, $endsAt: Timestamp!, $updatedAt: Timestamp!) {
          businessSubscription_update(id: $id, data: { status: "EXPIRED", endsAt: $endsAt, updatedAt: $updatedAt })
        }`,
        { id: prev.id, endsAt: nowIso, updatedAt: nowIso }
      );
    }
  }

  const endsAt = new Date(Date.now() + validityDays * 24 * 60 * 60 * 1000).toISOString();
  const trialEndsAt = status === "TRIAL" ? endsAt : null;
  await executeAdminGraphql(
    `mutation AssignNewSub(
      $businessId: UUID! $planCode: String! $billingCycle: String! $status: String!
      $maxBranches: Int! $maxUsers: Int! $startsAt: Timestamp! $endsAt: Timestamp! $trialEndsAt: Timestamp
    ) {
      businessSubscription_insert(data: {
        businessId: $businessId planCode: $planCode billingCycle: $billingCycle status: $status
        maxBranches: $maxBranches maxUsers: $maxUsers startsAt: $startsAt endsAt: $endsAt trialEndsAt: $trialEndsAt
      })
    }`,
    { businessId, planCode, billingCycle, status, maxBranches, maxUsers, startsAt: nowIso, endsAt, trialEndsAt }
  );

  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: "SUBSCRIPTION_CHANGED",
    targetType: "BUSINESS",
    targetId: businessId,
    businessName: bizRes.business.name,
    summary: `Assigned plan ${planCode} (${status}) to "${bizRes.business.name}"`,
  });

  return { ok: true };
}

// --- User Management & Firebase Auth Security ---

function toUserBizVerificationStatus(biz) {
  const st = String(biz?.status || (biz?.isActive ? "ACTIVE" : "SUSPENDED")).toUpperCase();
  if (st === "PENDING") return "PENDING";
  if (st === "REJECTED") return "REJECTED";
  if (st === "SUSPENDED") return "SUSPENDED";
  if (st === "BLOCKED") return "BLOCKED";
  if (st === "ARCHIVED") return "ARCHIVED";
  return "APPROVED";
}

async function fetchAllCollectionPages(queryTemplate, fieldName, pageSize = 500) {
  const all = [];
  let offset = 0;
  while (true) {
    const data = await executeAdminGraphql(queryTemplate, { limit: pageSize, offset });
    const batch = Array.isArray(data?.[fieldName]) ? data[fieldName] : [];
    all.push(...batch);
    if (batch.length < pageSize) break;
    offset += pageSize;
    if (offset >= 25000) break; // safety guard
  }
  return all;
}

/**
 * Pure row-builder & filter engine for Super Admin /admin/users.
 * Strips authUid from public rows so sensitive Firebase identifiers are never exposed.
 */
export function buildPlatformUserRows({
  users = [],
  memberships = [],
  userRoles = [],
  customerRecords = [],
  businesses = [],
  branches = [],
  subscriptions = [],
  search = "",
  businessId = "ALL",
  businessStatus = "ALL",
  roleCode = "ALL",
  status = "ALL",
  accountType = "ALL",
  fromDate = "",
  toDate = "",
  sortBy = "createdAt_desc",
  page = 1,
  pageSize = 20,
} = {}) {
  const businessById = new Map();
  for (const b of businesses) {
    if (b?.id) businessById.set(b.id, b);
  }
  const activeBusinesses = businesses.filter(
    (b) => String(b?.status || "").toUpperCase() !== "ARCHIVED"
  );

  const branchCountByBiz = new Map();
  for (const br of branches) {
    if (!br?.businessId) continue;
    branchCountByBiz.set(br.businessId, (branchCountByBiz.get(br.businessId) || 0) + 1);
  }

  const latestSubByBiz = new Map();
  const sortedSubs = [...subscriptions].sort((a, b) =>
    String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
  );
  for (const sub of sortedSubs) {
    if (sub?.businessId && !latestSubByBiz.has(sub.businessId)) {
      latestSubByBiz.set(sub.businessId, sub);
    }
  }

  const rolesByMembership = new Map();
  for (const ur of userRoles) {
    if (!ur?.membershipId) continue;
    if (!rolesByMembership.has(ur.membershipId)) rolesByMembership.set(ur.membershipId, []);
    if (ur.role?.code) rolesByMembership.get(ur.membershipId).push(String(ur.role.code).toUpperCase());
  }

  const memByUser = new Map();
  for (const m of memberships) {
    if (!m?.userId) continue;
    const biz = businessById.get(m.businessId) || m.business || null;
    const sub = latestSubByBiz.get(m.businessId) || null;
    const rawBizStatus = String(
      biz?.status || (biz?.isActive ? "ACTIVE" : "SUSPENDED")
    ).toUpperCase();
    const verificationStatus = toUserBizVerificationStatus(biz);
    if (!memByUser.has(m.userId)) memByUser.set(m.userId, []);
    memByUser.get(m.userId).push({
      id: m.id,
      businessId: m.businessId,
      businessName: biz?.name || "Unknown",
      businessSlug: biz?.slug || "",
      businessType: biz?.businessType || null,
      city: biz?.city || null,
      status: rawBizStatus,
      verificationStatus,
      isActive: Boolean(biz?.isActive),
      branchCount: branchCountByBiz.get(m.businessId) ?? 0,
      planCode: sub?.planCode || null,
      subscriptionStatus: sub?.status || null,
      roles: rolesByMembership.get(m.id) || [],
    });
  }

  const customersByUser = new Map();
  for (const c of customerRecords) {
    if (!c?.authUserId) continue;
    if (!customersByUser.has(c.authUserId)) customersByUser.set(c.authUserId, []);
    customersByUser.get(c.authUserId).push({
      id: c.id,
      businessId: c.businessId,
      businessName: c.business?.name || "Unknown",
      businessSlug: c.business?.slug || "",
      phone: sanitizeCustomerPhone(c.phone),
      segment: c.segment || "NEW",
      loyaltyTier: c.loyaltyTier || "BRONZE",
      loyaltyPoints: Number(c.loyaltyPoints) || 0,
      totalOrders: Number(c.totalOrders) || 0,
      totalSpent: Number(c.totalSpent) || 0,
      lastPurchaseAt: c.lastPurchaseAt || null,
      isActive: Boolean(c.isActive),
      createdAt: c.createdAt,
    });
  }

  const authUidByUserId = new Map();

  let rows = users.map((u) => {
    if (u.authUid) authUidByUserId.set(u.id, u.authUid);
    const bizList = memByUser.get(u.id) || [];
    const ownedBusinesses = bizList.filter((b) => (b.roles || []).includes("BUSINESS_OWNER"));
    const custList = customersByUser.get(u.id) || [];
    const isSuper = Boolean(u.isSuperAdmin || u.isPlatformAdmin);
    const isOwner = ownedBusinesses.length > 0;
    const primaryRole = isSuper
      ? "SUPER_ADMIN"
      : isOwner
      ? "BUSINESS_OWNER"
      : bizList[0]?.roles?.[0] || (custList.length > 0 ? "CUSTOMER" : "BUSINESS_USER");
    const cleanPhone =
      sanitizeCustomerPhone(u.phone) ||
      custList.map((c) => c.phone).find(Boolean) ||
      "";
    const associatedBusinessMap = new Map();
    for (const b of bizList) {
      associatedBusinessMap.set(b.businessId, {
        businessId: b.businessId,
        businessName: b.businessName,
        businessType: b.businessType,
        status: b.status,
        verificationStatus: b.verificationStatus,
        planCode: b.planCode,
        subscriptionStatus: b.subscriptionStatus,
        branchCount: b.branchCount,
        relation: b.roles?.[0] || "STAFF",
      });
    }
    for (const c of custList) {
      if (!associatedBusinessMap.has(c.businessId)) {
        associatedBusinessMap.set(c.businessId, {
          businessId: c.businessId,
          businessName: c.businessName,
          relation: "CUSTOMER",
        });
      }
    }
    const totalOrders = custList.reduce((sum, c) => sum + c.totalOrders, 0);
    const totalSpent = custList.reduce((sum, c) => sum + c.totalSpent, 0);
    const lastPurchaseAt =
      custList
        .map((c) => c.lastPurchaseAt)
        .filter(Boolean)
        .sort()
        .pop() || null;
    const latestActivityAt =
      [u.lastLoginAt, lastPurchaseAt, u.createdAt].filter(Boolean).sort().pop() || null;

    return {
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      phone: cleanPhone,
      isSuperAdmin: isSuper,
      isOwner,
      ownedBusinessCount: ownedBusinesses.length,
      ownedBusinesses,
      isActive: Boolean(u.isActive),
      primaryRole,
      businesses: bizList,
      customerProfiles: custList,
      associatedBusinesses: [...associatedBusinessMap.values()],
      totalOrders,
      totalSpent,
      lastPurchaseAt,
      latestActivityAt,
      createdAt: u.createdAt,
      lastLoginAt: u.lastLoginAt,
    };
  });

  const summary = {
    totalUsers: rows.length,
    ownerCount: rows.filter((u) => u.isOwner).length,
    customerCount: rows.filter((u) => u.primaryRole === "CUSTOMER" || u.customerProfiles.length > 0).length,
    staffCount: rows.filter((u) => u.isSuperAdmin || u.businesses.length > 0).length,
    activeCount: rows.filter((u) => u.isActive).length,
  };

  if (accountType === "OWNERS") {
    rows = rows.filter((u) => u.isOwner);
  } else if (accountType === "CUSTOMERS") {
    rows = rows.filter((u) => u.primaryRole === "CUSTOMER" || u.customerProfiles.length > 0);
  } else if (accountType === "STAFF") {
    rows = rows.filter((u) => u.isSuperAdmin || u.businesses.length > 0);
  }

  const q = String(search || "").trim().toLowerCase();
  if (q) {
    rows = rows.filter((u) =>
      [
        u.fullName,
        u.email,
        u.phone,
        ...u.associatedBusinesses.map((b) => b.businessName),
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }
  if (businessId && businessId !== "ALL") {
    rows = rows.filter((u) => u.associatedBusinesses.some((b) => b.businessId === businessId));
  }
  if (businessStatus && businessStatus !== "ALL") {
    const targetBs = String(businessStatus).trim().toUpperCase();
    rows = rows.filter((u) =>
      u.businesses.some((b) => b.status === targetBs || b.verificationStatus === targetBs)
    );
  }
  if (roleCode && roleCode !== "ALL") {
    rows = rows.filter((u) => u.primaryRole === roleCode || u.businesses.some((b) => b.roles.includes(roleCode)));
  }
  if (status === "ACTIVE") rows = rows.filter((u) => u.isActive);
  else if (status === "INACTIVE") rows = rows.filter((u) => !u.isActive);

  const fromMs =
    fromDate && /^\d{4}-\d{2}-\d{2}$/.test(fromDate)
      ? new Date(`${fromDate}T00:00:00.000Z`).getTime()
      : null;
  const toMs =
    toDate && /^\d{4}-\d{2}-\d{2}$/.test(toDate)
      ? new Date(`${toDate}T23:59:59.999Z`).getTime()
      : null;
  if (fromMs !== null) {
    rows = rows.filter((u) => u.createdAt && new Date(u.createdAt).getTime() >= fromMs);
  }
  if (toMs !== null) {
    rows = rows.filter((u) => u.createdAt && new Date(u.createdAt).getTime() <= toMs);
  }

  switch (String(sortBy || "createdAt_desc")) {
    case "createdAt_asc":
      rows.sort((a, b) => String(a.createdAt || "").localeCompare(String(b.createdAt || "")));
      break;
    case "name_asc":
      rows.sort((a, b) => String(a.fullName || "").localeCompare(String(b.fullName || "")));
      break;
    case "businessCount_desc":
      rows.sort(
        (a, b) =>
          b.ownedBusinessCount - a.ownedBusinessCount ||
          String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
      );
      break;
    case "lastActivity_desc":
      rows.sort((a, b) =>
        String(b.latestActivityAt || "").localeCompare(String(a.latestActivityAt || ""))
      );
      break;
    case "createdAt_desc":
    default:
      rows.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
      break;
  }

  const total = rows.length;
  const pNum = Math.max(1, Number(page) || 1);
  const pSize = Math.max(1, Math.min(100, Number(pageSize) || 20));
  const pagedUsers = rows.slice((pNum - 1) * pSize, pNum * pSize);

  return {
    pagedUsers,
    allMatching: rows,
    total,
    summary,
    page: pNum,
    pageSize: pSize,
    businesses: activeBusinesses.map((b) => ({ id: b.id, name: b.name })),
    authUidByUserId,
  };
}

export async function listPlatformUsers({
  search = "",
  businessId = "ALL",
  businessStatus = "ALL",
  roleCode = "ALL",
  status = "ALL",
  accountType = "ALL",
  fromDate = "",
  toDate = "",
  sortBy = "createdAt_desc",
  page = 1,
  pageSize = 20,
} = {}) {
  // Fetch complete collections with explicit limit/offset pagination so Data Connect's
  // default 100-row cap never truncates recently registered business owners or memberships.
  const [users, memberships, userRoles, customerRecords, businesses, branches, subscriptions] =
    await Promise.all([
      fetchAllCollectionPages(
        `query UsersPage($limit: Int!, $offset: Int!) {
          userProfiles(limit: $limit, offset: $offset, orderBy: [{ createdAt: DESC }]) {
            id authUid fullName email phone isSuperAdmin isPlatformAdmin isActive lastLoginAt createdAt
          }
        }`,
        "userProfiles"
      ),
      fetchAllCollectionPages(
        `query MembershipsPage($limit: Int!, $offset: Int!) {
          businessMemberships(limit: $limit, offset: $offset, orderBy: [{ createdAt: DESC }]) {
            id businessId userId branchId status isActive createdAt
            business { id name slug businessType city status isActive }
          }
        }`,
        "businessMemberships"
      ),
      fetchAllCollectionPages(
        `query UserRolesPage($limit: Int!, $offset: Int!) {
          userRoles(limit: $limit, offset: $offset) {
            membershipId businessId userId role { id code name }
          }
        }`,
        "userRoles"
      ),
      fetchAllCollectionPages(
        `query CustomersPage($limit: Int!, $offset: Int!) {
          customers(limit: $limit, offset: $offset, orderBy: [{ createdAt: DESC }]) {
            id authUserId businessId fullName phone email segment loyaltyTier loyaltyPoints totalOrders totalSpent lastPurchaseAt isActive createdAt
            business { id name slug }
          }
        }`,
        "customers"
      ),
      fetchAllCollectionPages(
        `query BusinessesPage($limit: Int!, $offset: Int!) {
          businesses(limit: $limit, offset: $offset, orderBy: [{ createdAt: DESC }]) {
            id name slug businessType city state status isActive createdAt
          }
        }`,
        "businesses"
      ),
      fetchAllCollectionPages(
        `query BranchesPage($limit: Int!, $offset: Int!) {
          branches(limit: $limit, offset: $offset) {
            id businessId isActive
          }
        }`,
        "branches"
      ),
      fetchAllCollectionPages(
        `query SubscriptionsPage($limit: Int!, $offset: Int!) {
          businessSubscriptions(limit: $limit, offset: $offset, orderBy: [{ createdAt: DESC }]) {
            id businessId planCode billingCycle status createdAt
          }
        }`,
        "businessSubscriptions"
      ),
    ]);

  const built = buildPlatformUserRows({
    users,
    memberships,
    userRoles,
    customerRecords,
    businesses,
    branches,
    subscriptions,
    search,
    businessId,
    businessStatus,
    roleCode,
    status,
    accountType,
    fromDate,
    toDate,
    sortBy,
    page,
    pageSize,
  });

  const authMap = new Map();
  const uids = built.pagedUsers
    .map((u) => built.authUidByUserId.get(u.id))
    .filter(Boolean);
  if (uids.length > 0) {
    try {
      const fbRes = await getAdminAuth().getUsers(uids.map((uid) => ({ uid })));
      for (const fbUser of fbRes.users || []) {
        authMap.set(fbUser.uid, {
          emailVerified: Boolean(fbUser.emailVerified),
          providers: (fbUser.providerData || []).map((p) => p.providerId).filter(Boolean),
        });
      }
    } catch {
      // Fallback gracefully when Firebase Admin Auth batch lookup is unavailable
    }
  }

  const enrichedPage = built.pagedUsers.map((u) => {
    const uid = built.authUidByUserId.get(u.id);
    const authInfo = uid ? authMap.get(uid) : null;
    return {
      ...u,
      emailVerified: authInfo ? authInfo.emailVerified : null,
      authProviders: authInfo ? authInfo.providers : [],
    };
  });

  return {
    users: enrichedPage,
    allMatching: built.allMatching,
    total: built.total,
    summary: built.summary,
    page: built.page,
    pageSize: built.pageSize,
    businesses: built.businesses,
  };
}

export async function createPlatformUser(session, body) {
  const fullName = String(body?.fullName || "").trim();
  const email = normalizeEmail(body?.email);
  const phone = normalizePhone(body?.phone);
  const businessId = body?.businessId ? String(body.businessId).trim() : null;
  const roleCode = String(body?.roleCode || "EMPLOYEE").trim().toUpperCase();

  if (!fullName || !isValidEmail(email) || !isValidPhone(phone)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Valid full name, email, and phone are required." };
  }
  if (roleCode === "SUPER_ADMIN") {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Cannot assign SUPER_ADMIN via user creation form." };
  }

  const dup = await executeAdminGraphql(
    `query CheckDupUser($email: String!, $phone: String!) {
      byEmail: userProfiles(where: { email: { eq: $email } }, limit: 1) { id }
      byPhone: userProfiles(where: { phone: { eq: $phone } }, limit: 1) { id }
    }`,
    { email, phone }
  );
  if (dup?.byEmail?.length || dup?.byPhone?.length) {
    return { ok: false, status: 409, code: "DUPLICATE_USER", message: "A user with this email or phone already exists." };
  }

  const adminAuth = getAdminAuth();
  const tempPassword = `${crypto.randomBytes(12).toString("hex")}!Aa1`;
  let fbUser;
  try {
    fbUser = await adminAuth.createUser({ email, password: tempPassword, displayName: fullName });
  } catch (err) {
    return { ok: false, status: 422, code: "AUTH_ERROR", message: err?.message || "Unable to create Firebase Auth user." };
  }

  const userId = crypto.randomUUID();
  try {
    await executeAdminGraphql(
      `mutation InsertUserProf($id: UUID!, $authUid: String!, $email: String!, $phone: String!, $fullName: String!) {
        userProfile_insert(data: { id: $id, authUid: $authUid, email: $email, phone: $phone, fullName: $fullName, isSuperAdmin: false, isPlatformAdmin: false, isActive: true })
      }`,
      { id: userId, authUid: fbUser.uid, email, phone, fullName }
    );

    if (businessId && isValidUuid(businessId)) {
      const bizInfo = await executeAdminGraphql(
        `query BizForUser($businessId: UUID!, $roleCode: String!) {
          branches(where: { businessId: { eq: $businessId } }, limit: 1) { id }
          roles(where: { _and: [{ businessId: { eq: $businessId } }, { code: { eq: $roleCode } }] }, limit: 1) { id }
        }`,
        { businessId, roleCode }
      );
      const branchId = bizInfo?.branches?.[0]?.id || null;
      let roleId = bizInfo?.roles?.[0]?.id;
      if (!roleId) {
        roleId = crypto.randomUUID();
        await executeAdminGraphql(
          `mutation InsRole($id: UUID!, $businessId: UUID!, $code: String!, $name: String!) {
            role_insert(data: { id: $id, businessId: $businessId, code: $code, name: $name, isSystem: false })
          }`,
          { id: roleId, businessId, code: roleCode, name: ROLE_LABELS[roleCode] || roleCode }
        );
      }
      const membershipId = crypto.randomUUID();
      await executeAdminGraphql(
        `mutation InsMemRole($membershipId: UUID!, $businessId: UUID!, $userId: UUID!, $branchId: UUID, $roleId: UUID!) {
          businessMembership_insert(data: { id: $membershipId, businessId: $businessId, userId: $userId, branchId: $branchId, status: "ACTIVE", isActive: true })
          userRole_insert(data: { businessId: $businessId, membershipId: $membershipId, userId: $userId, roleId: $roleId, branchId: $branchId })
        }`,
        { membershipId, businessId, userId, branchId, roleId }
      );
    }
  } catch (err) {
    await adminAuth.deleteUser(fbUser.uid).catch(() => null);
    throw err;
  }

  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: "USER_CREATED",
    targetType: "USER",
    targetId: userId,
    summary: `Created user "${fullName}" (${email})`,
  });

  return { ok: true, userId };
}

export async function updatePlatformUser(session, userId, body) {
  if (!isValidUuid(userId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid userId." };
  }
  if (body?.isSuperAdmin !== undefined || body?.isPlatformAdmin !== undefined) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Super Admin privilege cannot be modified here." };
  }

  const existingData = await executeAdminGraphql(
    `query GetU($id: UUID!) { userProfile(id: $id) { id authUid fullName email phone isActive isSuperAdmin } }`,
    { id: userId }
  );
  const existing = existingData?.userProfile;
  if (!existing) return { ok: false, status: 404, code: "NOT_FOUND", message: "User not found." };

  const isActive = typeof body?.isActive === "boolean" ? body.isActive : existing.isActive;
  if (userId === session.user.id && !isActive) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "You cannot deactivate your own Super Admin account." };
  }

  const fullName = body?.fullName ? String(body.fullName).trim() : existing.fullName;
  const phone = body?.phone !== undefined ? normalizePhone(body.phone) : existing.phone;

  await executeAdminGraphql(
    `mutation UpdU($id: UUID!, $fullName: String!, $phone: String, $isActive: Boolean!, $updatedAt: Timestamp!) {
      userProfile_update(id: $id, data: { fullName: $fullName, phone: $phone, isActive: $isActive, updatedAt: $updatedAt })
    }`,
    { id: userId, fullName, phone: phone || null, isActive, updatedAt: new Date().toISOString() }
  );

  invalidateAuthContextCache(existing.authUid);
  if (!isActive) {
    await revokeAllUserSessions(userId, {
      authUid: existing.authUid,
      revokedByUserId: session.user.id,
    });
  }

  const action =
    isActive !== existing.isActive
      ? isActive
        ? "USER_ACTIVATED"
        : "USER_DEACTIVATED"
      : "USER_EDITED";

  await recordPlatformAudit({
    actorUserId: session.user.id,
    action,
    targetType: "USER",
    targetId: userId,
    reason: body?.reason || null,
    summary: `${action.replace(/_/g, " ")} for "${fullName}" (${existing.email})`,
  });

  return { ok: true };
}

export async function performUserSecurityAction(session, userId, action) {
  if (!isValidUuid(userId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid userId." };
  }
  const existingData = await executeAdminGraphql(
    `query GetU($id: UUID!) { userProfile(id: $id) { id authUid fullName email isSuperAdmin } }`,
    { id: userId }
  );
  const user = existingData?.userProfile;
  if (!user) return { ok: false, status: 404, code: "NOT_FOUND", message: "User not found." };

  const adminAuth = getAdminAuth();
  if (action === "RESET_PASSWORD") {
    if (!user.email) {
      return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "User has no email address for password reset." };
    }
    const dispatchRes = await sendFirebasePasswordReset(user.email).catch(() => null);
    if (!dispatchRes?.ok) {
      return {
        ok: false,
        status: 502,
        code: "PASSWORD_RESET_DISPATCH_FAILED",
        message: "Unable to dispatch password reset email right now.",
      };
    }
    await recordPlatformAudit({
      actorUserId: session.user.id,
      action: "PASSWORD_RESET_INITIATED",
      targetType: "USER",
      targetId: userId,
      summary: `Dispatched Firebase password reset email for ${user.email}`,
    });
    return { ok: true, resetEmailSent: true };
  }

  if (action === "FORCE_LOGOUT") {
    await adminAuth.revokeRefreshTokens(user.authUid);
    await revokeAllUserSessions(user.id, {
      authUid: user.authUid,
      revokedByUserId: session.user.id,
    });
    await recordPlatformAudit({
      actorUserId: session.user.id,
      action: "USER_FORCE_LOGOUT",
      targetType: "USER",
      targetId: userId,
      summary: `Revoked Firebase refresh tokens and active sessions (force logout) for ${user.email || user.fullName}`,
    });
    return { ok: true, revoked: true };
  }

  return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Unsupported security action." };
}

// --- Roles & Permissions Matrix ---

export async function listPlatformRoles() {
  const data = await executeAdminGraphql(
    `query { roleModulePermissions { id roleCode roleName description isSystem moduleCode isVisible canView canCreate canEdit canDelete updatedAt } }`,
    {}
  );
  const rows = data?.roleModulePermissions || [];
  const byRole = new Map();

  for (const r of rows) {
    if (!byRole.has(r.roleCode)) {
      byRole.set(r.roleCode, {
        roleCode: r.roleCode,
        roleName: r.roleName,
        description: r.description || "",
        isSystem: Boolean(r.isSystem),
        modules: {},
      });
    }
    byRole.get(r.roleCode).modules[r.moduleCode] = {
      isVisible: Boolean(r.isVisible),
      canView: Boolean(r.canView),
      canCreate: Boolean(r.canCreate),
      canEdit: Boolean(r.canEdit),
      canDelete: Boolean(r.canDelete),
    };
  }

  // Ensure standard roles are represented even before custom edits
  const standardRoles = [
    USER_ROLES.BUSINESS_OWNER,
    USER_ROLES.BUSINESS_ADMIN,
    USER_ROLES.BRANCH_MANAGER,
    USER_ROLES.CASHIER,
    USER_ROLES.SALES_STAFF,
    USER_ROLES.EMPLOYEE,
  ];
  for (const roleCode of standardRoles) {
    if (!byRole.has(roleCode)) {
      const defaults = ROLE_DEFAULT_PERMISSIONS[roleCode] || [];
      const modules = {};
      for (const mod of APP_MODULES) {
        if (mod.code === "SUPER_ADMIN") {
          modules[mod.code] = { isVisible: false, canView: false, canCreate: false, canEdit: false, canDelete: false };
          continue;
        }
        const canView = mod.viewPerms.length === 0 || mod.viewPerms.some((p) => defaults.includes(p));
        const canCreate = mod.createPerms.some((p) => defaults.includes(p));
        const canEdit = mod.editPerms.some((p) => defaults.includes(p));
        const canDelete = mod.deletePerms.some((p) => defaults.includes(p));
        modules[mod.code] = {
          isVisible: canView,
          canView,
          canCreate,
          canEdit,
          canDelete,
        };
      }
      byRole.set(roleCode, {
        roleCode,
        roleName: ROLE_LABELS[roleCode] || roleCode,
        description: "Standard platform role",
        isSystem: true,
        modules,
      });
    }
  }

  return {
    roles: Array.from(byRole.values()),
    modules: APP_MODULES.map((m) => ({ code: m.code, label: m.label })),
  };
}

export async function upsertPlatformRolePermissions(session, body) {
  const roleCode = String(body?.roleCode || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_]+/g, "_");
  const roleName = String(body?.roleName || ROLE_LABELS[roleCode] || roleCode).trim();
  const description = body?.description ? String(body.description).trim().slice(0, 255) : "";
  const modules = body?.modules || {};

  if (!roleCode) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Role code is required." };
  }
  if (roleCode === "SUPER_ADMIN") {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "SUPER_ADMIN permissions cannot be modified or created as a business role.",
    };
  }

  const existingData = await executeAdminGraphql(
    `query GetRolePerms($roleCode: String!) {
      roleModulePermissions(where: { roleCode: { eq: $roleCode } }) { id moduleCode }
    }`,
    { roleCode }
  );
  const existingMap = new Map(
    (existingData?.roleModulePermissions || []).map((r) => [r.moduleCode, r.id])
  );
  const isSystem = Object.values(USER_ROLES).includes(roleCode);
  const nowIso = new Date().toISOString();

  for (const mod of APP_MODULES) {
    const cfg = modules[mod.code] || {
      isVisible: false,
      canView: false,
      canCreate: false,
      canEdit: false,
      canDelete: false,
    };
    // Prevent non-super-admin roles from ever granting SUPER_ADMIN module access
    const safeCfg =
      mod.code === "SUPER_ADMIN"
        ? { isVisible: false, canView: false, canCreate: false, canEdit: false, canDelete: false }
        : {
            isVisible: Boolean(cfg.isVisible),
            canView: Boolean(cfg.canView),
            canCreate: Boolean(cfg.canCreate),
            canEdit: Boolean(cfg.canEdit),
            canDelete: Boolean(cfg.canDelete),
          };

    const existingId = existingMap.get(mod.code);
    if (existingId) {
      await executeAdminGraphql(
        `mutation UpdRolePerm($id: UUID!, $roleName: String!, $description: String, $isVisible: Boolean!, $canView: Boolean!, $canCreate: Boolean!, $canEdit: Boolean!, $canDelete: Boolean!, $updatedAt: Timestamp!) {
          roleModulePermission_update(id: $id, data: {
            roleName: $roleName description: $description isVisible: $isVisible
            canView: $canView canCreate: $canCreate canEdit: $canEdit canDelete: $canDelete updatedAt: $updatedAt
          })
        }`,
        { id: existingId, roleName, description, ...safeCfg, updatedAt: nowIso }
      );
    } else {
      await executeAdminGraphql(
        `mutation InsRolePerm($roleCode: String!, $roleName: String!, $description: String, $isSystem: Boolean!, $moduleCode: String!, $isVisible: Boolean!, $canView: Boolean!, $canCreate: Boolean!, $canEdit: Boolean!, $canDelete: Boolean!) {
          roleModulePermission_insert(data: {
            roleCode: $roleCode roleName: $roleName description: $description isSystem: $isSystem
            moduleCode: $moduleCode isVisible: $isVisible canView: $canView canCreate: $canCreate
            canEdit: $canEdit canDelete: $canDelete
          })
        }`,
        { roleCode, roleName, description, isSystem, moduleCode: mod.code, ...safeCfg }
      );
    }
  }

  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: existingMap.size > 0 ? "PERMISSIONS_UPDATED" : "ROLE_CREATED",
    targetType: "ROLE",
    summary: `Updated module visibility & CRUD permissions for role ${roleName} (${roleCode})`,
  });

  return { ok: true, ...(await listPlatformRoles()) };
}

export async function deletePlatformRole(session, roleCode) {
  const code = String(roleCode || "").trim().toUpperCase();
  if (Object.values(USER_ROLES).includes(code)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "System roles cannot be deleted." };
  }
  const existingData = await executeAdminGraphql(
    `query GetRolePerms($roleCode: String!) { roleModulePermissions(where: { roleCode: { eq: $roleCode } }) { id } }`,
    { roleCode: code }
  );
  for (const r of existingData?.roleModulePermissions || []) {
    await executeAdminGraphql(`mutation DelRP($id: UUID!) { roleModulePermission_delete(id: $id) }`, { id: r.id });
  }
  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: "ROLE_DELETED",
    targetType: "ROLE",
    summary: `Deleted custom role ${code}`,
  });
  return { ok: true, ...(await listPlatformRoles()) };
}

// --- Audit Logs ---

export async function listPlatformActivity({
  search = "",
  action = "ALL",
  businessName = "ALL",
  fromDate = "",
  toDate = "",
  page = 1,
  pageSize = 25,
} = {}) {
  const data = await executeAdminGraphql(Q_PLATFORM_ALL, {});
  let logs = [...(data?.platformAuditLogs || [])].sort((a, b) =>
    String(b.createdAt).localeCompare(String(a.createdAt))
  );

  const actionsSet = new Set();
  const bizSet = new Set();
  for (const l of logs) {
    if (l.action) actionsSet.add(l.action);
    if (l.businessName) bizSet.add(l.businessName);
  }

  const q = String(search || "").trim().toLowerCase();
  if (q) {
    logs = logs.filter((l) =>
      [l.action, l.summary, l.businessName, l.reason, l.actor?.fullName, l.actor?.email]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }
  if (action !== "ALL") logs = logs.filter((l) => l.action === action);
  if (businessName !== "ALL") logs = logs.filter((l) => l.businessName === businessName);
  if (fromDate) {
    const fromMs = new Date(`${fromDate}T00:00:00.000Z`).getTime();
    logs = logs.filter((l) => new Date(l.createdAt).getTime() >= fromMs);
  }
  if (toDate) {
    const toMs = new Date(`${toDate}T23:59:59.999Z`).getTime();
    logs = logs.filter((l) => new Date(l.createdAt).getTime() <= toMs);
  }

  const total = logs.length;
  const pNum = Math.max(1, Number(page) || 1);
  const pSize = Math.max(1, Math.min(100, Number(pageSize) || 25));

  return {
    auditLogs: logs.slice((pNum - 1) * pSize, pNum * pSize),
    allMatching: logs,
    total,
    page: pNum,
    pageSize: pSize,
    actions: Array.from(actionsSet).sort(),
    businesses: Array.from(bizSet).sort(),
  };
}
