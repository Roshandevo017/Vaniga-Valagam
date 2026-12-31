import crypto from "node:crypto";
import { PRICING_TIERS } from "@/data/landing";
import { PLAN_QUOTAS } from "@/lib/auth/register";
import { hasPermission, USER_ROLES } from "@/lib/auth/rbac";
import { isValidUuid } from "@/lib/branch/service";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import {
  getPaymentProviderById,
  isMockPaymentsEnabled as isConfigMockPaymentsEnabled,
  PAYMENT_MODES,
  PAYMENT_PROVIDER_IDS,
  resolveSubscriptionPaymentProvider,
} from "@/lib/payments";
import {
  claimWebhookEvent,
  completeWebhookEvent,
  failWebhookEvent,
} from "@/lib/payments/webhookStore";
import { getAuthoritativePlans } from "@/lib/subscription/planCatalogStore";
import { calculatePlanGstBreakdown } from "@/lib/subscription/planCatalog";
import { getPlatformGstConfig } from "@/lib/admin/billing";

export const SUBSCRIPTION_STATUSES = [
  "TRIAL",
  "ACTIVE",
  "PENDING",
  "EXPIRED",
  "CANCELLED",
];

const Q_GET_BUSINESS_SUBSCRIPTIONS = `
  query GetBusinessSubscriptionOverview($businessId: UUID!) {
    business(id: $businessId) {
      id
      name
      state
      city
      postalCode
      taxIdentifier
    }
    businessSubscriptions(where: { businessId: { eq: $businessId } }) {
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
    subscriptionPayments(where: { businessId: { eq: $businessId } }) {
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
    }
    branches(where: { businessId: { eq: $businessId } }) {
      id
      isActive
    }
    businessMemberships(where: { businessId: { eq: $businessId } }) {
      id
      isActive
      status
    }
    customers(where: { businessId: { eq: $businessId } }) {
      id
    }
    subscriptionPlans {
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
    }
  }
`;

const Q_LIST_SUBSCRIPTION_PLANS = `
  query ListConfiguredPlans {
    subscriptionPlans {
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
    }
  }
`;

const Q_GET_SUBSCRIPTION_BY_ID = `
  query GetSubscriptionById($id: UUID!) {
    businessSubscription(id: $id) {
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
  }
`;

const Q_GET_PAYMENT_BY_ID = `
  query GetSubscriptionPaymentById($id: UUID!) {
    subscriptionPayment(id: $id) {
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
    }
  }
`;

const Q_GET_PAYMENT_BY_PROVIDER_ORDER_ID = `
  query GetSubscriptionPaymentByProviderOrderId($providerOrderId: String!) {
    subscriptionPayments(where: { providerOrderId: { eq: $providerOrderId } }, limit: 1) {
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
        email
      }
    }
  }
`;

const M_INSERT_SUBSCRIPTION = `
  mutation InsertBusinessSubscription(
    $id: UUID!
    $businessId: UUID!
    $planCode: String!
    $billingCycle: String!
    $status: String!
    $maxBranches: Int!
    $maxUsers: Int!
    $startsAt: Timestamp
    $endsAt: Timestamp
    $trialEndsAt: Timestamp
  ) {
    businessSubscription_insert(
      data: {
        id: $id
        businessId: $businessId
        planCode: $planCode
        billingCycle: $billingCycle
        status: $status
        maxBranches: $maxBranches
        maxUsers: $maxUsers
        startsAt: $startsAt
        endsAt: $endsAt
        trialEndsAt: $trialEndsAt
      }
    )
  }
`;

const M_UPDATE_SUBSCRIPTION = `
  mutation UpdateBusinessSubscription(
    $id: UUID!
    $status: String!
    $startsAt: Timestamp
    $endsAt: Timestamp
    $cancelledAt: Timestamp
    $updatedAt: Timestamp!
  ) {
    businessSubscription_update(
      id: $id
      data: {
        status: $status
        startsAt: $startsAt
        endsAt: $endsAt
        cancelledAt: $cancelledAt
        updatedAt: $updatedAt
      }
    )
  }
`;

const M_INSERT_PAYMENT = `
  mutation InsertSubscriptionPayment(
    $id: UUID!
    $businessId: UUID!
    $subscriptionId: UUID!
    $actorUserId: UUID
    $planCode: String!
    $billingCycle: String!
    $amount: Float!
    $currency: String!
    $provider: String!
    $providerOrderId: String
    $providerPaymentId: String
    $status: String!
    $verifiedAt: Timestamp
  ) {
    subscriptionPayment_insert(
      data: {
        id: $id
        businessId: $businessId
        subscriptionId: $subscriptionId
        actorUserId: $actorUserId
        planCode: $planCode
        billingCycle: $billingCycle
        amount: $amount
        currency: $currency
        provider: $provider
        providerOrderId: $providerOrderId
        providerPaymentId: $providerPaymentId
        status: $status
        verifiedAt: $verifiedAt
      }
    )
  }
`;

const M_UPDATE_PAYMENT_VERIFIED = `
  mutation VerifySubscriptionPayment(
    $id: UUID!
    $providerPaymentId: String!
    $status: String!
    $verifiedAt: Timestamp!
  ) {
    subscriptionPayment_update(
      id: $id
      data: {
        providerPaymentId: $providerPaymentId
        status: $status
        verifiedAt: $verifiedAt
      }
    )
  }
`;

const M_UPDATE_PAYMENT_STATUS = `
  mutation UpdateSubscriptionPaymentStatus(
    $id: UUID!
    $status: String!
  ) {
    subscriptionPayment_update(
      id: $id
      data: {
        status: $status
      }
    )
  }
`;

const M_INSERT_AUDIT = `
  mutation InsertSubAudit(
    $actorUserId: UUID
    $action: String!
    $targetType: String!
    $targetId: UUID
    $summary: String!
    $metadataJson: String
  ) {
    platformAuditLog_insert(
      data: {
        actorUserId: $actorUserId
        action: $action
        targetType: $targetType
        targetId: $targetId
        summary: $summary
        metadataJson: $metadataJson
      }
    )
  }
`;

export function normalizePlanFeatures(input) {
  if (Array.isArray(input)) {
    return input.map((s) => String(s ?? "").trim()).filter(Boolean);
  }
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.map((s) => String(s ?? "").trim()).filter(Boolean);
        }
      } catch {
        // fall through to delimiter split
      }
    }
    return trimmed
      .split(/[\r\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function normalizeDbPlans(rawPlans = [], { includeInactive = false } = {}) {
  return rawPlans
    .filter((p) => includeInactive || p.isActive !== false)
    .map((p) => {
      const features = normalizePlanFeatures(p.featuresJson || "[]");
      const monthly = Number(p.price ?? 0);
      const annual = Number(p.annualPrice ?? monthly);
      const maxBranches = Number(p.maxBranches ?? 1);
      const maxUsers = Number(p.maxEmployees ?? 2);
      const maxCustomers = Number(p.maxCustomers ?? 500);
      return {
        id: p.id,
        code: String(p.code).toUpperCase(),
        name: p.name || p.code,
        tagline: p.tagline || "",
        monthlyPrice: monthly,
        annualPrice: annual,
        currency: "INR",
        validityDays: Number(p.validityDays ?? 30),
        maxBranches,
        maxUsers,
        maxEmployees: maxUsers,
        maxCustomers,
        isActive: p.isActive !== false,
        limits: `${maxBranches >= 999999 ? "Unlimited" : maxBranches} Branches · ${maxUsers >= 999999 ? "Unlimited" : maxUsers} Users · ${maxCustomers >= 999999 ? "Unlimited" : maxCustomers} Customers`,
        features,
      };
    })
    .sort((a, b) => a.monthlyPrice - b.monthlyPrice);
}

export function getConfiguredPlans() {
  const tierMap = new Map(
    PRICING_TIERS.map((t) => [String(t.id).toUpperCase(), t])
  );
  return Object.entries(PLAN_QUOTAS).map(([code, quota]) => {
    const tier = tierMap.get(code) || {};
    const baseFeatures = Array.isArray(tier.features) ? [...tier.features] : [];
    if (["BASIC", "PREMIUM", "GOLD"].includes(code) && !baseFeatures.includes("ONLINE_SHOP")) {
      baseFeatures.push("ONLINE_SHOP");
    }
    if (!baseFeatures.includes("STORE_PICKUP_RESERVATION")) {
      baseFeatures.push("STORE_PICKUP_RESERVATION");
    }
    return {
      code,
      name: tier.name || code,
      tagline: tier.tagline || "",
      monthlyPrice: Number(tier.monthlyPrice ?? 0),
      annualPrice: Number(tier.annualPrice ?? 0),
      currency: "INR",
      validityDays: 30,
      maxBranches: quota.maxBranches,
      maxUsers: quota.maxUsers,
      maxEmployees: quota.maxUsers,
      maxCustomers: 500,
      isActive: true,
      defaultStatus: quota.status,
      limits: tier.limits || `${quota.maxBranches} Branches · ${quota.maxUsers} Users`,
      features: baseFeatures,
    };
  });
}

function mergePlansWithDefaults(rawDbPlans = [], { includeInactive = false } = {}) {
  if (Array.isArray(rawDbPlans) && rawDbPlans.length > 0) {
    return normalizeDbPlans(rawDbPlans, { includeInactive });
  }
  return getConfiguredPlans();
}

export async function getConfiguredPlansFromDb({ includeInactive = false } = {}) {
  const unified = await getAuthoritativePlans({ includeInactive });
  if (unified.length > 0) return unified;
  return getConfiguredPlans();
}

export function isMockPaymentsEnabled() {
  return isConfigMockPaymentsEnabled();
}

export function getConfiguredPaymentProvider() {
  const resolved = resolveSubscriptionPaymentProvider();
  return {
    configured: resolved.configured,
    provider: resolved.provider,
    mode: resolved.mode,
    isTestMode: Boolean(resolved.isTestMode),
    isSimulated: Boolean(resolved.isSimulated),
    label: resolved.label,
    keyId: resolved.keyId || null,
    message: resolved.message,
  };
}

export function getSubscriptionPermissions(session) {
  const perms = session?.user?.permissions || [];
  const role = session?.user?.role;
  const canRead =
    hasPermission(perms, "subscription:read") ||
    role === USER_ROLES.BUSINESS_OWNER ||
    role === USER_ROLES.BUSINESS_ADMIN;
  const canManage =
    hasPermission(perms, "subscription:manage") ||
    role === USER_ROLES.BUSINESS_OWNER;
  return { canRead, canManage };
}

function computePeriodEnd(billingCycle, validityDays = 30, fromDate = new Date()) {
  const days =
    billingCycle === "ANNUAL"
      ? Math.max(365, Number(validityDays || 30) * 12)
      : Math.max(1, Number(validityDays || 30));
  return new Date(fromDate.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
}

function isSubscriptionExpired(sub, nowMs = Date.now()) {
  if (!sub) return false;
  if (sub.status === "EXPIRED" || sub.status === "CANCELLED") return true;
  const exp = sub.status === "TRIAL" ? sub.trialEndsAt || sub.endsAt : sub.endsAt;
  if (!exp) return false;
  return new Date(exp).getTime() <= nowMs;
}

function normalizeLimit(val) {
  if (val === null || val === undefined) return null;
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0 || n >= 999999) return null;
  return n;
}

const Q_GET_ACTIVE_SUB_ONLY = `
  query GetActiveSubForBusiness($businessId: UUID!) {
    businessSubscriptions(where: { businessId: { eq: $businessId } }) {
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
    subscriptionPlans {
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
    }
  }
`;

/**
 * Shared server-side source of truth for active subscription & plan limits
 * used by Business Management, Branch Management, and Employee Management.
 */
export async function getActiveSubscriptionForBusiness(businessId) {
  if (!businessId) return null;
  const data = await executeAdminGraphql(Q_GET_ACTIVE_SUB_ONLY, { businessId });
  const nowMs = Date.now();
  const subs = [...(data?.businessSubscriptions || [])]
    .map((s) => {
      const effectiveStatus =
        (s.status === "ACTIVE" || s.status === "TRIAL") && isSubscriptionExpired(s, nowMs)
          ? "EXPIRED"
          : s.status;
      return { ...s, effectiveStatus };
    })
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

  const activeSub =
    subs.find((s) => s.effectiveStatus === "ACTIVE" || s.effectiveStatus === "TRIAL") || null;
  const latestSub = activeSub || subs[0] || null;

  const allPlans = mergePlansWithDefaults(data?.subscriptionPlans || [], { includeInactive: true });
  const planCode = activeSub?.planCode || latestSub?.planCode || null;
  const planDef = planCode
    ? allPlans.find((p) => p.code === String(planCode).toUpperCase()) || null
    : null;

  if (!latestSub) {
    return {
      id: null,
      planCode: "NONE",
      planName: "No Active Plan",
      billingCycle: null,
      status: "NONE",
      isActive: false,
      startsAt: null,
      endsAt: null,
      trialEndsAt: null,
      maxBranches: 0,
      maxUsers: 0,
      maxEmployees: 0,
      maxCustomers: 0,
      features: [],
    };
  }

  return {
    id: latestSub.id,
    planCode: latestSub.planCode,
    planName: planDef?.name || latestSub.planCode,
    billingCycle: latestSub.billingCycle,
    status: latestSub.effectiveStatus,
    isActive: Boolean(activeSub),
    startsAt: latestSub.startsAt || null,
    endsAt: latestSub.endsAt || null,
    trialEndsAt: latestSub.trialEndsAt || null,
    maxBranches: activeSub ? normalizeLimit(activeSub.maxBranches ?? planDef?.maxBranches) : 0,
    maxUsers: activeSub ? normalizeLimit(activeSub.maxUsers ?? planDef?.maxUsers) : 0,
    maxEmployees: activeSub ? normalizeLimit(activeSub.maxUsers ?? planDef?.maxUsers) : 0,
    maxCustomers: activeSub ? normalizeLimit(planDef?.maxCustomers) : 0,
    features: planDef?.features || [],
  };
}

export async function getSubscriptionOverviewForBusiness(businessId) {
  const [data, authPlans, allAuthPlans] = await Promise.all([
    executeAdminGraphql(Q_GET_BUSINESS_SUBSCRIPTIONS, { businessId }),
    getAuthoritativePlans({ includeInactive: false }).catch(() => []),
    getAuthoritativePlans({ includeInactive: true }).catch(() => []),
  ]);
  const gstCfg = getPlatformGstConfig();
  const biz = data?.business || null;
  const nowMs = Date.now();
  const history = [...(data?.businessSubscriptions || [])]
    .map((s) => {
      if ((s.status === "ACTIVE" || s.status === "TRIAL") && isSubscriptionExpired(s, nowMs)) {
        return { ...s, effectiveStatus: "EXPIRED" };
      }
      return { ...s, effectiveStatus: s.status };
    })
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const payments = [...(data?.subscriptionPayments || [])].sort((a, b) =>
    String(b.createdAt).localeCompare(String(a.createdAt))
  );

  const currentSubscription =
    history.find((s) => s.effectiveStatus === "ACTIVE" || s.effectiveStatus === "TRIAL") ||
    history[0] ||
    null;

  const plans = authPlans.length > 0
    ? authPlans
    : mergePlansWithDefaults(data?.subscriptionPlans || [], { includeInactive: false });
  const allPlans = allAuthPlans.length > 0
    ? allAuthPlans
    : mergePlansWithDefaults(data?.subscriptionPlans || [], { includeInactive: true });

  const currentPlanDef = currentSubscription
    ? allPlans.find((p) => p.code === String(currentSubscription.planCode).toUpperCase())
    : null;

  const activeBranches = (data?.branches || []).filter((b) => b.isActive).length;
  const activeUsers = (data?.businessMemberships || []).filter(
    (m) => m.isActive && m.status === "ACTIVE"
  ).length;
  const totalCustomers = (data?.customers || []).length;

  return {
    currentSubscription: currentSubscription
      ? {
          ...currentSubscription,
          planName: currentPlanDef?.name || currentSubscription.planCode,
          isArchivedPlan: currentPlanDef ? currentPlanDef.isActive === false : false,
          features: currentPlanDef?.features || [],
        }
      : null,
    history,
    payments,
    plans,
    gstInfo: {
      configured: gstCfg.configured,
      gstRate: gstCfg.gstRate,
      supplierState: gstCfg.state,
      supplierGstin: gstCfg.gstin,
      sacCode: gstCfg.sacCode,
      buyerState: biz?.state || null,
      buyerGstin: biz?.taxIdentifier || null,
      businessName: biz?.name || null,
    },
    usage: {
      usedBranches: activeBranches,
      maxBranches: currentSubscription?.maxBranches ?? null,
      usedUsers: activeUsers,
      maxUsers: currentSubscription?.maxUsers ?? null,
      usedCustomers: totalCustomers,
      maxCustomers: currentPlanDef?.maxCustomers ?? null,
    },
    paymentProvider: getConfiguredPaymentProvider(),
  };
}

export async function changeSubscriptionPlan(session, body) {
  const businessId = session.business.id;
  const action = String(body?.action || "CHANGE_PLAN").trim().toUpperCase();
  if (!["CHANGE_PLAN", "RENEW", "CANCEL"].includes(action)) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Action must be CHANGE_PLAN, RENEW, or CANCEL.",
    };
  }

  const overview = await getSubscriptionOverviewForBusiness(businessId);

  if (action === "CANCEL") {
    const current = overview.currentSubscription;
    if (!current || current.status === "CANCELLED") {
      return {
        ok: false,
        status: 422,
        code: "VALIDATION_ERROR",
        message: "No active or trial subscription to cancel.",
      };
    }
    const now = new Date().toISOString();
    await executeAdminGraphql(M_UPDATE_SUBSCRIPTION, {
      id: current.id,
      status: "CANCELLED",
      startsAt: current.startsAt || current.createdAt,
      endsAt: current.endsAt || null,
      cancelledAt: now,
      updatedAt: now,
    });
    return {
      ok: true,
      status: 200,
      data: {
        cancelled: true,
        overview: await getSubscriptionOverviewForBusiness(businessId),
      },
    };
  }

  const planCode = String(body?.planCode || "").trim().toUpperCase();
  const plans = overview.plans?.length ? overview.plans : await getConfiguredPlansFromDb();
  const targetPlan = plans.find((p) => p.code === planCode);
  if (!targetPlan) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Select a valid configured subscription plan.",
    };
  }

  const billingCycle = String(body?.billingCycle || "MONTHLY").trim().toUpperCase();
  if (!["MONTHLY", "ANNUAL"].includes(billingCycle)) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "billingCycle must be MONTHLY or ANNUAL.",
    };
  }

  if (
    action !== "RENEW" &&
    overview.currentSubscription &&
    overview.currentSubscription.effectiveStatus === "ACTIVE" &&
    overview.currentSubscription.planCode === targetPlan.code &&
    overview.currentSubscription.billingCycle === billingCycle
  ) {
    return {
      ok: false,
      status: 422,
      code: "ALREADY_ON_PLAN",
      message: `Your business is already active on ${targetPlan.name} (${billingCycle}). Use Renew to extend validity.`,
    };
  }

  const rawBillingAmount =
    billingCycle === "ANNUAL"
      ? targetPlan.annualPrice > targetPlan.monthlyPrice * 2
        ? Number(targetPlan.annualPrice)
        : Number(targetPlan.annualPrice || 0) > 0
        ? Number(targetPlan.annualPrice) * 12
        : Number(targetPlan.monthlyPrice) * 12
      : Number(targetPlan.monthlyPrice);
  const gstInfo = overview.gstInfo || {};
  const gstBreakdown = calculatePlanGstBreakdown({
    price: rawBillingAmount,
    gstRate: targetPlan.gstRate ?? gstInfo.gstRate ?? 0,
    gstInclusive: Boolean(targetPlan.gstInclusive),
    supplierState: gstInfo.supplierState || null,
    supplierGstin: gstInfo.supplierGstin || null,
    recipientState: gstInfo.buyerState || null,
    recipientGstin: gstInfo.buyerGstin || null,
    currency: targetPlan.currency || "INR",
  });
  const amount = gstBreakdown.finalPrice;
  const now = new Date();
  const nowIso = now.toISOString();
  const newSubId = crypto.randomUUID();
  const newPayId = crypto.randomUUID();

  // Free plan (₹0) can be activated immediately without an external payment gateway
  if (amount <= 0) {
    for (const prev of overview.history || []) {
      if (prev.status === "ACTIVE" || prev.status === "TRIAL") {
        await executeAdminGraphql(M_UPDATE_SUBSCRIPTION, {
          id: prev.id,
          status: "EXPIRED",
          startsAt: prev.startsAt || prev.createdAt,
          endsAt: nowIso,
          cancelledAt: null,
          updatedAt: nowIso,
        });
      }
    }

    const endsAt = computePeriodEnd(billingCycle, targetPlan.validityDays, now);
    await executeAdminGraphql(M_INSERT_SUBSCRIPTION, {
      id: newSubId,
      businessId,
      planCode: targetPlan.code,
      billingCycle,
      status: "ACTIVE",
      maxBranches: targetPlan.maxBranches,
      maxUsers: targetPlan.maxUsers,
      startsAt: nowIso,
      endsAt,
      trialEndsAt: null,
    });

    await executeAdminGraphql(M_INSERT_PAYMENT, {
      id: newPayId,
      businessId,
      subscriptionId: newSubId,
      actorUserId: session.user.id,
      planCode: targetPlan.code,
      billingCycle,
      amount: 0,
      currency: "INR",
      provider: "FREE_PLAN",
      providerOrderId: null,
      providerPaymentId: null,
      status: "VERIFIED",
      verifiedAt: nowIso,
    });

    return {
      ok: true,
      status: 201,
      data: {
        activated: true,
        requiresPayment: false,
        overview: await getSubscriptionOverviewForBusiness(businessId),
      },
    };
  }

  // Paid plan: route through configured provider (MOCK_SANDBOX, RAZORPAY_TEST, or RAZORPAY_LIVE)
  const providerCfg = resolveSubscriptionPaymentProvider();
  if (!providerCfg.configured || !providerCfg.instance) {
    return {
      ok: false,
      status: 503,
      code: "PAYMENT_PROVIDER_NOT_CONFIGURED",
      message:
        providerCfg.message ||
        "Online payment checkout is currently unavailable until a payment gateway is integrated. Contact the platform administrator to assign a plan.",
    };
  }

  // Repeated request guard: reuse recent identical PENDING order for same business/plan/cycle/amount
  const tenMinutesAgo = Date.now() - 10 * 60 * 1000;
  const reusablePending = (overview.payments || []).find(
    (p) =>
      p.status === "PENDING" &&
      String(p.provider || "").toUpperCase() === String(providerCfg.provider).toUpperCase() &&
      String(p.planCode || "").toUpperCase() === targetPlan.code &&
      String(p.billingCycle || "").toUpperCase() === billingCycle &&
      Math.abs(Number(p.amount || 0) - amount) < 0.01 &&
      p.providerOrderId &&
      new Date(p.createdAt).getTime() >= tenMinutesAgo
  );

  if (reusablePending) {
    return {
      ok: true,
      status: 200,
      data: {
        activated: false,
        requiresPayment: true,
        reusedOrder: true,
        providerConfigured: true,
        provider: providerCfg.provider,
        mode: providerCfg.mode,
        isTestMode: Boolean(providerCfg.isTestMode),
        isSimulated: Boolean(providerCfg.isSimulated),
        orderId: reusablePending.providerOrderId,
        amount: Number(reusablePending.amount),
        amountPaise: Math.round(Number(reusablePending.amount) * 100),
        currency: reusablePending.currency || "INR",
        keyId: providerCfg.keyId || null,
        subscriptionId: reusablePending.subscriptionId,
        paymentId: reusablePending.id,
        planCode: targetPlan.code,
        planName: targetPlan.name,
        billingCycle,
        overview,
      },
    };
  }

  const orderResult = await providerCfg.instance.createOrder({
    amountInInr: amount,
    currency: "INR",
    receipt: `sub_${newPayId.replace(/-/g, "").slice(0, 16)}`,
    notes: {
      businessId,
      subscriptionId: newSubId,
      paymentId: newPayId,
      planCode: targetPlan.code,
      billingCycle,
      domain: "SAAS_SUBSCRIPTION",
    },
  });

  if (!orderResult.ok) {
    return {
      ok: false,
      status: orderResult.status || 502,
      code: orderResult.code || "GATEWAY_ORDER_FAILED",
      message: orderResult.message || "Unable to initialize payment order.",
    };
  }

  await executeAdminGraphql(M_INSERT_SUBSCRIPTION, {
    id: newSubId,
    businessId,
    planCode: targetPlan.code,
    billingCycle,
    status: "PENDING",
    maxBranches: targetPlan.maxBranches,
    maxUsers: targetPlan.maxUsers,
    startsAt: null,
    endsAt: null,
    trialEndsAt: null,
  });

  await executeAdminGraphql(M_INSERT_PAYMENT, {
    id: newPayId,
    businessId,
    subscriptionId: newSubId,
    actorUserId: session.user.id,
    planCode: targetPlan.code,
    billingCycle,
    amount,
    currency: orderResult.currency || "INR",
    provider: providerCfg.provider,
    providerOrderId: orderResult.orderId,
    providerPaymentId: null,
    status: "PENDING",
    verifiedAt: null,
  });

  return {
    ok: true,
    status: 201,
    data: {
      activated: false,
      requiresPayment: true,
      providerConfigured: true,
      provider: providerCfg.provider,
      mode: providerCfg.mode,
      isTestMode: Boolean(providerCfg.isTestMode),
      isSimulated: Boolean(providerCfg.isSimulated),
      orderId: orderResult.orderId,
      amount,
      amountPaise: orderResult.amountPaise,
      currency: orderResult.currency || "INR",
      keyId: orderResult.keyId || null,
      subscriptionId: newSubId,
      paymentId: newPayId,
      planCode: targetPlan.code,
      planName: targetPlan.name,
      billingCycle,
      overview: await getSubscriptionOverviewForBusiness(businessId),
    },
  };
}

export async function verifySubscriptionPayment(session, body) {
  if (!isMockPaymentsEnabled()) {
    return {
      ok: false,
      status: 403,
      code: "MOCK_PAYMENTS_DISABLED",
      message:
        "Simulated payment verification is disabled outside development or when ENABLE_MOCK_PAYMENTS is not true.",
    };
  }

  const rawOutcome = String(body?.outcome || "SUCCESS").trim().toUpperCase();
  const outcome = rawOutcome === "VERIFIED" ? "SUCCESS" : rawOutcome;
  if (!["SUCCESS", "FAILED", "CANCELLED"].includes(outcome)) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "outcome must be SUCCESS, FAILED, or CANCELLED.",
    };
  }

  const paymentId = String(body?.paymentId || "").trim();

  if (!isValidUuid(paymentId)) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Valid paymentId is required.",
    };
  }

  const payData = await executeAdminGraphql(Q_GET_PAYMENT_BY_ID, { id: paymentId });
  const payment = payData?.subscriptionPayment;
  if (!payment) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Payment record not found." };
  }
  if (payment.businessId !== session.business.id) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Access denied." };
  }
  if (String(payment.provider || "").toUpperCase() !== "MOCK_SANDBOX") {
    return {
      ok: false,
      status: 403,
      code: "INVALID_PAYMENT_PROVIDER",
      message: "Only MOCK_SANDBOX transactions can be verified via the mock payment endpoint.",
    };
  }
  if (payment.status === "VERIFIED") {
    return {
      ok: false,
      status: 409,
      code: "ALREADY_VERIFIED",
      message: "This payment has already been verified.",
    };
  }
  if (payment.status === "FAILED" || payment.status === "CANCELLED") {
    return {
      ok: false,
      status: 409,
      code: "PAYMENT_ALREADY_FINALIZED",
      message: `This payment is already ${payment.status} and cannot be re-verified.`,
    };
  }

  const suppliedOrderId = body?.providerOrderId ? String(body.providerOrderId).trim() : null;
  if (suppliedOrderId && payment.providerOrderId && suppliedOrderId !== payment.providerOrderId) {
    return {
      ok: false,
      status: 422,
      code: "ORDER_MISMATCH",
      message: "Mock order ID does not match the stored payment record.",
    };
  }

  // Handle explicit FAILED or CANCELLED payment outcomes without activating any subscription
  if (outcome === "FAILED" || outcome === "CANCELLED") {
    const nowIso = new Date().toISOString();
    await executeAdminGraphql(M_UPDATE_PAYMENT_STATUS, {
      id: payment.id,
      status: outcome,
    });
    const subData = await executeAdminGraphql(Q_GET_SUBSCRIPTION_BY_ID, {
      id: payment.subscriptionId,
    });
    const sub = subData?.businessSubscription;
    if (sub && sub.status === "PENDING") {
      await executeAdminGraphql(M_UPDATE_SUBSCRIPTION, {
        id: sub.id,
        status: "CANCELLED",
        startsAt: null,
        endsAt: null,
        cancelledAt: nowIso,
        updatedAt: nowIso,
      });
    }

    if (outcome === "FAILED" && session?.user?.email) {
      import("@/lib/email/service")
        .then(({ sendTransactionalEmail }) =>
          sendTransactionalEmail({
            toEmail: session.user.email,
            toName: session.user.fullName || "Business Owner",
            template: "payment_failure",
            variables: {
              ownerName: session.user.fullName || "Business Owner",
              businessName: session.business.name || "Your Business",
              planName: payment.planCode,
              amount: payment.amount,
              currency: payment.currency || "INR",
              reason: "Simulated payment failure in development sandbox.",
            },
            dedupeKey: `mock-fail:${payment.id}`,
            businessId: session.business.id,
            actorUserId: session.user.id,
            skipAudit: true,
          })
        )
        .catch(() => null);
    }

    return {
      ok: true,
      verified: false,
      status: outcome,
      isTestMode: true,
      overview: await getSubscriptionOverviewForBusiness(session.business.id),
    };
  }

  // SUCCESS outcome: verify server-side and automatically activate subscription
  const now = new Date();
  const nowIso = now.toISOString();
  const mockPaymentId = `mock_pay_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;

  await executeAdminGraphql(M_UPDATE_PAYMENT_VERIFIED, {
    id: payment.id,
    providerPaymentId: mockPaymentId,
    status: "VERIFIED",
    verifiedAt: nowIso,
  });

  // Check existing subscriptions to preserve remaining paid time on renewal & prevent duplicates
  const existingOverview = await executeAdminGraphql(Q_GET_BUSINESS_SUBSCRIPTIONS, {
    businessId: session.business.id,
  });

  let isRenewal = false;
  let extensionAnchor = now;
  for (const prev of existingOverview?.businessSubscriptions || []) {
    if (
      prev.id !== payment.subscriptionId &&
      (prev.status === "ACTIVE" || prev.status === "TRIAL")
    ) {
      const prevEnd = prev.endsAt ? new Date(prev.endsAt) : null;
      if (
        prev.status === "ACTIVE" &&
        String(prev.planCode || "").toUpperCase() === String(payment.planCode || "").toUpperCase() &&
        prevEnd &&
        !Number.isNaN(prevEnd.getTime()) &&
        prevEnd.getTime() > extensionAnchor.getTime()
      ) {
        isRenewal = true;
        extensionAnchor = prevEnd;
      }

      await executeAdminGraphql(M_UPDATE_SUBSCRIPTION, {
        id: prev.id,
        status: "EXPIRED",
        startsAt: prev.startsAt || prev.createdAt,
        endsAt: nowIso,
        cancelledAt: null,
        updatedAt: nowIso,
      });
    }
  }

  const subData = await executeAdminGraphql(Q_GET_SUBSCRIPTION_BY_ID, {
    id: payment.subscriptionId,
  });
  const sub = subData?.businessSubscription;
  let activatedEndsAt = null;
  let resolvedPlanName = payment.planCode;

  if (sub) {
    const plans = await getConfiguredPlansFromDb();
    const planDef = plans.find((p) => p.code === String(sub.planCode).toUpperCase());
    if (planDef?.name) resolvedPlanName = planDef.name;
    activatedEndsAt = computePeriodEnd(
      sub.billingCycle,
      planDef?.validityDays ?? 30,
      extensionAnchor
    );
    await executeAdminGraphql(M_UPDATE_SUBSCRIPTION, {
      id: sub.id,
      status: "ACTIVE",
      startsAt: nowIso,
      endsAt: activatedEndsAt,
      cancelledAt: null,
      updatedAt: nowIso,
    });
  }

  await executeAdminGraphql(M_INSERT_AUDIT, {
    actorUserId: session.user.id,
    action: "SUBSCRIPTION_MOCK_PAYMENT_VERIFIED",
    targetType: "SUBSCRIPTION",
    targetId: payment.subscriptionId,
    summary: `[TEST/SIMULATED] Verified mock payment ${mockPaymentId} and activated ${payment.planCode} (${payment.billingCycle})`,
    metadataJson: JSON.stringify({
      paymentId: payment.id,
      provider: "MOCK_SANDBOX",
      isTestMode: true,
      amount: payment.amount,
      isRenewal,
    }),
  }).catch(() => null);

  // Generate immutable invoice snapshot (non-blocking fallback if invoice insert fails)
  let invoiceNumber = null;
  try {
    const { getOrCreateBillingInvoice } = await import("@/lib/admin/billing");
    const invRes = await getOrCreateBillingInvoice(session, payment.id, {
      scopedBusinessId: session.business.id,
    });
    if (invRes?.ok && invRes.document?.invoiceNumber) {
      invoiceNumber = invRes.document.invoiceNumber;
    }
  } catch {
    invoiceNumber = null;
  }

  // Send transactional confirmation + activation emails via Brevo (non-blocking)
  if (session?.user?.email) {
    const validUntilDisplay = activatedEndsAt
      ? activatedEndsAt.slice(0, 10)
      : "-";
    import("@/lib/email/service")
      .then(async ({ sendTransactionalEmail }) => {
        await sendTransactionalEmail({
          toEmail: session.user.email,
          toName: session.user.fullName || "Business Owner",
          template: "payment_confirmation",
          variables: {
            ownerName: session.user.fullName || "Business Owner",
            businessName: session.business.name || "Your Business",
            planName: resolvedPlanName,
            billingCycle: payment.billingCycle,
            amount: payment.amount,
            currency: payment.currency || "INR",
            paymentReference: invoiceNumber
              ? `${mockPaymentId} (Invoice: ${invoiceNumber})`
              : mockPaymentId,
            validUntil: validUntilDisplay,
          },
          dedupeKey: `mock-pay-confirm:${payment.id}`,
          businessId: session.business.id,
          actorUserId: session.user.id,
          skipAudit: true,
        });
        await sendTransactionalEmail({
          toEmail: session.user.email,
          toName: session.user.fullName || "Business Owner",
          template: "subscription_activated",
          variables: {
            ownerName: session.user.fullName || "Business Owner",
            businessName: session.business.name || "Your Business",
            planName: resolvedPlanName,
            billingCycle: payment.billingCycle,
            expiryDate: validUntilDisplay,
            renewed: isRenewal,
          },
          dedupeKey: `mock-sub-active:${payment.id}`,
          businessId: session.business.id,
          actorUserId: session.user.id,
          skipAudit: true,
        });
      })
      .catch(() => null);
  }

  return {
    ok: true,
    verified: true,
    status: "VERIFIED",
    isTestMode: true,
    invoiceNumber,
    providerPaymentId: mockPaymentId,
    overview: await getSubscriptionOverviewForBusiness(session.business.id),
  };
}

/**
 * Shared idempotent activator for verified Razorpay subscription payments
 * (used by both checkout verification and webhook processing).
 */
async function finalizeVerifiedRazorpayPayment({
  payment,
  providerPaymentId,
  actorUserId = null,
  businessName = "Business",
  notifyEmail = null,
  notifyName = "Business Owner",
  source = "CHECKOUT_VERIFY",
  auditSession = null,
}) {
  const providerId = String(payment.provider || "").toUpperCase();
  const isTestMode = providerId === PAYMENT_PROVIDER_IDS.RAZORPAY_TEST;
  const now = new Date();
  const nowIso = now.toISOString();

  await executeAdminGraphql(M_UPDATE_PAYMENT_VERIFIED, {
    id: payment.id,
    providerPaymentId,
    status: "VERIFIED",
    verifiedAt: nowIso,
  });

  const existingOverview = await executeAdminGraphql(Q_GET_BUSINESS_SUBSCRIPTIONS, {
    businessId: payment.businessId,
  });

  let isRenewal = false;
  let extensionAnchor = now;
  for (const prev of existingOverview?.businessSubscriptions || []) {
    if (
      prev.id !== payment.subscriptionId &&
      (prev.status === "ACTIVE" || prev.status === "TRIAL")
    ) {
      const prevEnd = prev.endsAt ? new Date(prev.endsAt) : null;
      if (
        prev.status === "ACTIVE" &&
        String(prev.planCode || "").toUpperCase() === String(payment.planCode || "").toUpperCase() &&
        prevEnd &&
        !Number.isNaN(prevEnd.getTime()) &&
        prevEnd.getTime() > extensionAnchor.getTime()
      ) {
        isRenewal = true;
        extensionAnchor = prevEnd;
      }

      await executeAdminGraphql(M_UPDATE_SUBSCRIPTION, {
        id: prev.id,
        status: "EXPIRED",
        startsAt: prev.startsAt || prev.createdAt,
        endsAt: nowIso,
        cancelledAt: null,
        updatedAt: nowIso,
      });
    }
  }

  const subData = await executeAdminGraphql(Q_GET_SUBSCRIPTION_BY_ID, {
    id: payment.subscriptionId,
  });
  const sub = subData?.businessSubscription;
  let activatedEndsAt = null;
  let resolvedPlanName = payment.planCode;

  if (sub) {
    const plans = await getConfiguredPlansFromDb();
    const planDef = plans.find((p) => p.code === String(sub.planCode).toUpperCase());
    if (planDef?.name) resolvedPlanName = planDef.name;
    activatedEndsAt = computePeriodEnd(
      sub.billingCycle,
      planDef?.validityDays ?? 30,
      extensionAnchor
    );
    await executeAdminGraphql(M_UPDATE_SUBSCRIPTION, {
      id: sub.id,
      status: "ACTIVE",
      startsAt: nowIso,
      endsAt: activatedEndsAt,
      cancelledAt: null,
      updatedAt: nowIso,
    });
  }

  await executeAdminGraphql(M_INSERT_AUDIT, {
    actorUserId: actorUserId || payment.actorUserId || null,
    action: isTestMode
      ? "SUBSCRIPTION_RAZORPAY_TEST_VERIFIED"
      : "SUBSCRIPTION_RAZORPAY_LIVE_VERIFIED",
    targetType: "SUBSCRIPTION",
    targetId: payment.subscriptionId,
    summary: `[${isTestMode ? "RAZORPAY TEST" : "RAZORPAY LIVE"}] Verified payment ${providerPaymentId} (${source}) and activated ${payment.planCode} (${payment.billingCycle})`,
    metadataJson: JSON.stringify({
      paymentId: payment.id,
      provider: providerId,
      isTestMode,
      amount: payment.amount,
      source,
      isRenewal,
    }),
  }).catch(() => null);

  let invoiceNumber = null;
  try {
    const { getOrCreateBillingInvoice } = await import("@/lib/admin/billing");
    const invRes = await getOrCreateBillingInvoice(
      auditSession || { user: { id: actorUserId || payment.actorUserId || null } },
      payment.id,
      { scopedBusinessId: payment.businessId }
    );
    if (invRes?.ok && invRes.document?.invoiceNumber) {
      invoiceNumber = invRes.document.invoiceNumber;
    }
  } catch {
    invoiceNumber = null;
  }

  if (notifyEmail) {
    const validUntilDisplay = activatedEndsAt ? activatedEndsAt.slice(0, 10) : "-";
    import("@/lib/email/service")
      .then(async ({ sendTransactionalEmail }) => {
        await sendTransactionalEmail({
          toEmail: notifyEmail,
          toName: notifyName,
          template: "payment_confirmation",
          variables: {
            ownerName: notifyName,
            businessName,
            planName: resolvedPlanName,
            billingCycle: payment.billingCycle,
            amount: payment.amount,
            currency: payment.currency || "INR",
            paymentReference: invoiceNumber
              ? `${providerPaymentId} (Invoice: ${invoiceNumber})`
              : providerPaymentId,
            validUntil: validUntilDisplay,
          },
          dedupeKey: `rzp-pay-confirm:${payment.id}`,
          businessId: payment.businessId,
          actorUserId: actorUserId || payment.actorUserId || null,
          skipAudit: true,
        });
        await sendTransactionalEmail({
          toEmail: notifyEmail,
          toName: notifyName,
          template: "subscription_activated",
          variables: {
            ownerName: notifyName,
            businessName,
            planName: resolvedPlanName,
            billingCycle: payment.billingCycle,
            expiryDate: validUntilDisplay,
            renewed: isRenewal,
          },
          dedupeKey: `rzp-sub-active:${payment.id}`,
          businessId: payment.businessId,
          actorUserId: actorUserId || payment.actorUserId || null,
          skipAudit: true,
        });
      })
      .catch(() => null);
  }

  return { invoiceNumber, activatedEndsAt, isRenewal, isTestMode };
}

/**
 * Verifies a Razorpay subscription payment server-side using HMAC signature
 * validation AND server-to-server Razorpay payment status verification.
 * Never trusts browser payment success responses alone.
 */
export async function verifyRazorpaySubscriptionPayment(session, body, { providerFactory = getPaymentProviderById } = {}) {
  const paymentId = String(body?.paymentId || "").trim();
  if (!isValidUuid(paymentId)) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Valid paymentId is required.",
    };
  }

  const payData = await executeAdminGraphql(Q_GET_PAYMENT_BY_ID, { id: paymentId });
  const payment = payData?.subscriptionPayment;
  if (!payment) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Payment record not found." };
  }
  if (payment.businessId !== session.business.id) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Access denied." };
  }

  const providerId = String(payment.provider || "").toUpperCase();
  if (
    providerId !== PAYMENT_PROVIDER_IDS.RAZORPAY_TEST &&
    providerId !== PAYMENT_PROVIDER_IDS.RAZORPAY_LIVE
  ) {
    return {
      ok: false,
      status: 403,
      code: "INVALID_PAYMENT_PROVIDER",
      message: "This payment record does not belong to Razorpay.",
    };
  }

  const isTestMode = providerId === PAYMENT_PROVIDER_IDS.RAZORPAY_TEST;

  // Idempotent return if already verified (e.g. webhook won the race or duplicate click)
  if (payment.status === "VERIFIED") {
    return {
      ok: true,
      verified: true,
      alreadyVerified: true,
      status: "VERIFIED",
      provider: providerId,
      isTestMode,
      providerPaymentId: payment.providerPaymentId || null,
      overview: await getSubscriptionOverviewForBusiness(session.business.id),
    };
  }

  // Handle explicit client cancellation or checkout failure notification
  const outcome = String(body?.outcome || "").trim().toUpperCase();
  if (outcome === "FAILED" || outcome === "CANCELLED") {
    if (payment.status === "PENDING") {
      const nowIso = new Date().toISOString();
      await executeAdminGraphql(M_UPDATE_PAYMENT_STATUS, {
        id: payment.id,
        status: outcome,
      });
      const subData = await executeAdminGraphql(Q_GET_SUBSCRIPTION_BY_ID, {
        id: payment.subscriptionId,
      });
      const sub = subData?.businessSubscription;
      if (sub && sub.status === "PENDING") {
        await executeAdminGraphql(M_UPDATE_SUBSCRIPTION, {
          id: sub.id,
          status: "CANCELLED",
          startsAt: null,
          endsAt: null,
          cancelledAt: nowIso,
          updatedAt: nowIso,
        });
      }
    }

    return {
      ok: true,
      verified: false,
      status: outcome,
      provider: providerId,
      isTestMode,
      overview: await getSubscriptionOverviewForBusiness(session.business.id),
    };
  }

  if (payment.status === "FAILED" || payment.status === "CANCELLED") {
    return {
      ok: false,
      status: 409,
      code: "PAYMENT_ALREADY_FINALIZED",
      message: `This payment is already ${payment.status} and cannot be re-verified.`,
    };
  }

  const razorpayOrderId = String(body?.razorpay_order_id || body?.orderId || "").trim();
  const razorpayPaymentId = String(body?.razorpay_payment_id || body?.providerPaymentId || "").trim();
  const razorpaySignature = String(body?.razorpay_signature || body?.signature || "").trim();

  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    return {
      ok: false,
      status: 422,
      code: "MISSING_RAZORPAY_FIELDS",
      message: "razorpay_order_id, razorpay_payment_id, and razorpay_signature are required.",
    };
  }

  if (payment.providerOrderId && razorpayOrderId !== payment.providerOrderId) {
    return {
      ok: false,
      status: 422,
      code: "ORDER_MISMATCH",
      message: "Razorpay order ID does not match the stored payment record.",
    };
  }

  const provider = providerFactory(providerId);
  if (!provider) {
    return {
      ok: false,
      status: 503,
      code: "PAYMENT_PROVIDER_NOT_CONFIGURED",
      message: "Razorpay provider is not available.",
    };
  }

  // 1. Cryptographic signature validation (HMAC-SHA256, timing-safe)
  const validSig = provider.verifyPaymentSignature({
    orderId: razorpayOrderId,
    paymentId: razorpayPaymentId,
    signature: razorpaySignature,
  });

  if (!validSig) {
    await executeAdminGraphql(M_INSERT_AUDIT, {
      actorUserId: session.user.id,
      action: "SUBSCRIPTION_PAYMENT_INVALID_SIGNATURE",
      targetType: "SUBSCRIPTION",
      targetId: payment.subscriptionId,
      summary: `Rejected invalid Razorpay signature for payment ${payment.id}`,
      metadataJson: JSON.stringify({ paymentId: payment.id, provider: providerId }),
    }).catch(() => null);
    return {
      ok: false,
      status: 400,
      code: "INVALID_SIGNATURE",
      message: "Payment signature verification failed.",
    };
  }

  // 2. Server-to-server payment status verification with Razorpay API
  const remote = await provider.fetchPaymentStatus(razorpayPaymentId);
  if (!remote.ok) {
    return {
      ok: false,
      status: remote.status || 502,
      code: remote.code || "PAYMENT_FETCH_FAILED",
      message: remote.message || "Unable to verify payment status with Razorpay.",
    };
  }

  if (remote.orderId && remote.orderId !== payment.providerOrderId) {
    return {
      ok: false,
      status: 400,
      code: "ORDER_MISMATCH",
      message: "Gateway payment does not match this subscription order.",
    };
  }

  const expectedPaise = Math.round(Number(payment.amount || 0) * 100);
  if (Number(remote.amountPaise) !== expectedPaise) {
    return {
      ok: false,
      status: 400,
      code: "AMOUNT_MISMATCH",
      message: "Verified payment amount does not match the expected subscription amount.",
    };
  }

  if (String(remote.currency || "").toUpperCase() !== String(payment.currency || "INR").toUpperCase()) {
    return {
      ok: false,
      status: 400,
      code: "CURRENCY_MISMATCH",
      message: "Verified payment currency does not match the expected currency.",
    };
  }

  if (remote.status === "failed") {
    const nowIso = new Date().toISOString();
    await executeAdminGraphql(M_UPDATE_PAYMENT_STATUS, {
      id: payment.id,
      status: "FAILED",
    });
    const subData = await executeAdminGraphql(Q_GET_SUBSCRIPTION_BY_ID, {
      id: payment.subscriptionId,
    });
    const sub = subData?.businessSubscription;
    if (sub && sub.status === "PENDING") {
      await executeAdminGraphql(M_UPDATE_SUBSCRIPTION, {
        id: sub.id,
        status: "CANCELLED",
        startsAt: null,
        endsAt: null,
        cancelledAt: nowIso,
        updatedAt: nowIso,
      });
    }
    return {
      ok: true,
      verified: false,
      status: "FAILED",
      provider: providerId,
      isTestMode,
      overview: await getSubscriptionOverviewForBusiness(session.business.id),
    };
  }

  if (!["captured", "authorized"].includes(remote.status)) {
    return {
      ok: false,
      status: 409,
      code: "PAYMENT_NOT_CAPTURED",
      message: `Payment is currently in status "${remote.status}" and has not been completed.`,
    };
  }

  const finalized = await finalizeVerifiedRazorpayPayment({
    payment,
    providerPaymentId: remote.paymentId,
    actorUserId: session.user.id,
    businessName: session.business.name || "Your Business",
    notifyEmail: session.user.email || null,
    notifyName: session.user.fullName || "Business Owner",
    source: "CHECKOUT_VERIFY",
    auditSession: session,
  });

  return {
    ok: true,
    verified: true,
    status: "VERIFIED",
    provider: providerId,
    isTestMode: finalized.isTestMode,
    invoiceNumber: finalized.invoiceNumber,
    providerPaymentId: remote.paymentId,
    overview: await getSubscriptionOverviewForBusiness(session.business.id),
  };
}

/**
 * Verifies and processes incoming Razorpay webhook events idempotently.
 * Handles delayed captures, failed payments, and duplicate deliveries safely.
 */
export async function handleRazorpayWebhookEvent(
  { rawBody, signature, eventId = "" },
  { providerFactory = getPaymentProviderById } = {}
) {
  if (!rawBody || !signature) {
    return {
      ok: false,
      status: 401,
      code: "INVALID_WEBHOOK_REQUEST",
      message: "Webhook body and signature are required.",
    };
  }

  // Verify against configured mode's webhook secret (never mix test/live secrets when LIVE is locked)
  const testProvider = providerFactory(PAYMENT_PROVIDER_IDS.RAZORPAY_TEST);
  const liveProvider = providerFactory(PAYMENT_PROVIDER_IDS.RAZORPAY_LIVE);

  let matchedProvider = null;
  if (testProvider?.webhookConfigured && testProvider.verifyWebhookSignature({ rawBody, signature })) {
    matchedProvider = testProvider;
  } else if (
    liveProvider?.authorized &&
    liveProvider?.webhookConfigured &&
    liveProvider.verifyWebhookSignature({ rawBody, signature })
  ) {
    matchedProvider = liveProvider;
  }

  if (!matchedProvider) {
    return {
      ok: false,
      status: 401,
      code: "INVALID_WEBHOOK_SIGNATURE",
      message: "Webhook signature verification failed.",
    };
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return {
      ok: false,
      status: 400,
      code: "INVALID_JSON",
      message: "Webhook payload must be valid JSON.",
    };
  }

  const eventName = String(payload?.event || "").trim().toLowerCase();
  const paymentEntity = payload?.payload?.payment?.entity || null;
  const orderEntity = payload?.payload?.order?.entity || null;
  const orderId = String(paymentEntity?.order_id || orderEntity?.id || "").trim();
  const rzpPaymentId = String(paymentEntity?.id || "").trim();

  const eventKey = eventId
    ? `ev:${eventId}`
    : `${eventName}:${orderId || "no-ord"}:${rzpPaymentId || "no-pay"}`;

  const claim = await claimWebhookEvent({
    eventKey,
    eventName,
    orderId,
    paymentId: rzpPaymentId,
    provider: matchedProvider.id,
  });

  if (!claim.claimed) {
    return {
      ok: true,
      duplicate: true,
      status: "DUPLICATE_IGNORED",
      event: eventName,
    };
  }

  try {
    if (!["payment.captured", "order.paid", "payment.failed"].includes(eventName)) {
      await completeWebhookEvent({
        eventKey,
        eventName,
        orderId,
        paymentId: rzpPaymentId,
        provider: matchedProvider.id,
        outcome: "IGNORED_EVENT_TYPE",
      });
      return {
        ok: true,
        duplicate: false,
        status: "IGNORED",
        event: eventName,
      };
    }

    if (!orderId) {
      await completeWebhookEvent({
        eventKey,
        eventName,
        orderId: null,
        paymentId: rzpPaymentId,
        provider: matchedProvider.id,
        outcome: "MISSING_ORDER_ID",
      });
      return {
        ok: true,
        duplicate: false,
        status: "MISSING_ORDER_ID",
        event: eventName,
      };
    }

    const found = await executeAdminGraphql(Q_GET_PAYMENT_BY_PROVIDER_ORDER_ID, {
      providerOrderId: orderId,
    });
    const payment = found?.subscriptionPayments?.[0] || null;
    if (!payment) {
      await completeWebhookEvent({
        eventKey,
        eventName,
        orderId,
        paymentId: rzpPaymentId,
        provider: matchedProvider.id,
        outcome: "ORDER_NOT_FOUND",
      });
      return {
        ok: true,
        duplicate: false,
        status: "ORDER_NOT_FOUND",
        event: eventName,
      };
    }

    // Enforce provider-mode matching (a test webhook cannot activate a live payment or vice versa)
    if (String(payment.provider || "").toUpperCase() !== matchedProvider.id) {
      await failWebhookEvent({ eventKey, error: "PROVIDER_MODE_MISMATCH" });
      return {
        ok: false,
        status: 403,
        code: "PROVIDER_MODE_MISMATCH",
        message: "Webhook provider mode does not match the payment record.",
      };
    }

    if (eventName === "payment.failed") {
      if (payment.status === "PENDING") {
        const nowIso = new Date().toISOString();
        await executeAdminGraphql(M_UPDATE_PAYMENT_STATUS, {
          id: payment.id,
          status: "FAILED",
        });
        const subData = await executeAdminGraphql(Q_GET_SUBSCRIPTION_BY_ID, {
          id: payment.subscriptionId,
        });
        const sub = subData?.businessSubscription;
        if (sub && sub.status === "PENDING") {
          await executeAdminGraphql(M_UPDATE_SUBSCRIPTION, {
            id: sub.id,
            status: "CANCELLED",
            startsAt: null,
            endsAt: null,
            cancelledAt: nowIso,
            updatedAt: nowIso,
          });
        }
      }
      await completeWebhookEvent({
        eventKey,
        eventName,
        orderId,
        paymentId: rzpPaymentId,
        provider: matchedProvider.id,
        outcome: payment.status === "VERIFIED" ? "SKIPPED_ALREADY_VERIFIED" : "MARKED_FAILED",
      });
      return {
        ok: true,
        duplicate: false,
        status: payment.status === "VERIFIED" ? "ALREADY_VERIFIED" : "FAILED_RECORDED",
        event: eventName,
      };
    }

    // payment.captured / order.paid
    if (payment.status === "VERIFIED") {
      await completeWebhookEvent({
        eventKey,
        eventName,
        orderId,
        paymentId: rzpPaymentId,
        provider: matchedProvider.id,
        outcome: "ALREADY_VERIFIED",
      });
      return {
        ok: true,
        duplicate: false,
        status: "ALREADY_VERIFIED",
        event: eventName,
      };
    }

    const expectedPaise = Math.round(Number(payment.amount || 0) * 100);
    const webhookAmountPaise = Number(paymentEntity?.amount ?? orderEntity?.amount_paid ?? expectedPaise);
    if (webhookAmountPaise !== expectedPaise) {
      await failWebhookEvent({ eventKey, error: "AMOUNT_MISMATCH" });
      return {
        ok: false,
        status: 400,
        code: "AMOUNT_MISMATCH",
        message: "Webhook payment amount does not match the expected subscription amount.",
      };
    }

    await finalizeVerifiedRazorpayPayment({
      payment,
      providerPaymentId: rzpPaymentId || `rzp_wh_${orderId}`,
      actorUserId: payment.actorUserId || null,
      businessName: payment.business?.name || "Business",
      notifyEmail: payment.business?.email || null,
      notifyName: "Business Owner",
      source: `WEBHOOK:${eventName}`,
    });

    await completeWebhookEvent({
      eventKey,
      eventName,
      orderId,
      paymentId: rzpPaymentId,
      provider: matchedProvider.id,
      outcome: "VERIFIED_AND_ACTIVATED",
    });

    return {
      ok: true,
      duplicate: false,
      status: "VERIFIED",
      event: eventName,
    };
  } catch (err) {
    await failWebhookEvent({
      eventKey,
      error: err?.message || "WEBHOOK_PROCESSING_FAILED",
    }).catch(() => null);
    throw err;
  }
}
