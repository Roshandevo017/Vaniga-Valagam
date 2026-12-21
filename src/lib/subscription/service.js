import crypto from "node:crypto";
import { PRICING_TIERS } from "@/data/landing";
import { PLAN_QUOTAS } from "@/lib/auth/register";
import { hasPermission, USER_ROLES } from "@/lib/auth/rbac";
import { isValidUuid } from "@/lib/branch/service";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";

export const SUBSCRIPTION_STATUSES = [
  "TRIAL",
  "ACTIVE",
  "PENDING",
  "EXPIRED",
  "CANCELLED",
];

const Q_GET_BUSINESS_SUBSCRIPTIONS = `
  query GetBusinessSubscriptionOverview($businessId: UUID!) {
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
      planCode
      billingCycle
      amount
      currency
      provider
      providerOrderId
      providerPaymentId
      status
      verifiedAt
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

function normalizeDbPlans(rawPlans = []) {
  return rawPlans
    .filter((p) => p.isActive !== false)
    .map((p) => {
      let features = [];
      try {
        features = JSON.parse(p.featuresJson || "[]");
      } catch {
        features = [];
      }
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
        validityDays: Number(p.validityDays ?? 30),
        maxBranches,
        maxUsers,
        maxCustomers,
        limits: `${maxBranches >= 999999 ? "Unlimited" : maxBranches} Branches · ${maxUsers >= 999999 ? "Unlimited" : maxUsers} Users · ${maxCustomers >= 999999 ? "Unlimited" : maxCustomers} Customers`,
        features: Array.isArray(features) ? features : [],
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
    return {
      code,
      name: tier.name || code,
      tagline: tier.tagline || "",
      monthlyPrice: Number(tier.monthlyPrice ?? 0),
      annualPrice: Number(tier.annualPrice ?? 0),
      validityDays: 30,
      maxBranches: quota.maxBranches,
      maxUsers: quota.maxUsers,
      maxCustomers: 500,
      defaultStatus: quota.status,
      limits: tier.limits || `${quota.maxBranches} Branches · ${quota.maxUsers} Users`,
      features: baseFeatures,
    };
  });
}

function mergePlansWithDefaults(rawDbPlans = []) {
  const defaults = getConfiguredPlans();
  if (rawDbPlans.length > 0) {
    const normalizedDb = normalizeDbPlans(rawDbPlans);
    const dbCodes = new Set(normalizedDb.map((p) => p.code));
    const missingDefaults = defaults.filter((d) => !dbCodes.has(d.code));
    return [...normalizedDb, ...missingDefaults].sort((a, b) => a.monthlyPrice - b.monthlyPrice);
  }
  return defaults;
}

export async function getConfiguredPlansFromDb() {
  const data = await executeAdminGraphql(Q_LIST_SUBSCRIPTION_PLANS, {});
  return mergePlansWithDefaults(data?.subscriptionPlans || []);
}

export function isMockPaymentsEnabled() {
  return (
    process.env.NODE_ENV === "development" &&
    String(process.env.ENABLE_MOCK_PAYMENTS || "").trim().toLowerCase() === "true"
  );
}

export function getConfiguredPaymentProvider() {
  if (isMockPaymentsEnabled()) {
    return {
      configured: true,
      provider: "MOCK_SANDBOX",
      isTestMode: true,
      label: "TEST / SIMULATED",
      keyId: null,
      message: "Development mock payment simulator is active (TEST / SIMULATED).",
    };
  }
  return {
    configured: false,
    provider: null,
    isTestMode: false,
    label: null,
    keyId: null,
    message:
      "Online payment checkout is currently unavailable until a payment gateway is integrated.",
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

  const plans = mergePlansWithDefaults(data?.subscriptionPlans || []);
  const planCode = activeSub?.planCode || latestSub?.planCode || null;
  const planDef = planCode
    ? plans.find((p) => p.code === String(planCode).toUpperCase()) || null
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
  const data = await executeAdminGraphql(Q_GET_BUSINESS_SUBSCRIPTIONS, { businessId });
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

  const plans = mergePlansWithDefaults(data?.subscriptionPlans || []);

  const currentPlanDef = currentSubscription
    ? plans.find((p) => p.code === String(currentSubscription.planCode).toUpperCase())
    : null;

  const activeBranches = (data?.branches || []).filter((b) => b.isActive).length;
  const activeUsers = (data?.businessMemberships || []).filter(
    (m) => m.isActive && m.status === "ACTIVE"
  ).length;
  const totalCustomers = (data?.customers || []).length;

  return {
    currentSubscription,
    history,
    payments,
    plans,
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

  const amount =
    billingCycle === "ANNUAL"
      ? targetPlan.annualPrice > targetPlan.monthlyPrice * 2
        ? Number(targetPlan.annualPrice)
        : Number(targetPlan.annualPrice) * 12
      : Number(targetPlan.monthlyPrice);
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

  // Paid plan: allow dev-only mock payment simulator when explicitly enabled
  const providerCfg = getConfiguredPaymentProvider();
  if (!providerCfg.configured || providerCfg.provider !== "MOCK_SANDBOX") {
    return {
      ok: false,
      status: 503,
      code: "PAYMENT_PROVIDER_NOT_CONFIGURED",
      message:
        providerCfg.message ||
        "Online payment checkout is currently unavailable until a payment gateway is integrated. Contact the platform administrator to assign a plan.",
    };
  }

  const mockOrderId = `mock_ord_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;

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
    currency: "INR",
    provider: "MOCK_SANDBOX",
    providerOrderId: mockOrderId,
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
      provider: "MOCK_SANDBOX",
      isTestMode: true,
      orderId: mockOrderId,
      amount,
      currency: "INR",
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

  // Send Mailtrap sandbox confirmation + activation emails (non-blocking)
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
