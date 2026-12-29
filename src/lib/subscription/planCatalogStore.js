import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import {
  getPlatformConfigRecord,
  upsertPlatformConfigRecord,
} from "@/lib/admin/platformConfigStore";
import { getPlatformGstConfig } from "@/lib/admin/billing";
import {
  normalizeUnifiedPlan,
  PLAN_CATALOG_META_KEY,
  sortUnifiedPlans,
} from "@/lib/subscription/planCatalog";

const Q_ALL_SUBSCRIPTION_PLANS = `
  query GetAuthoritativePlans {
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
  }
`;

export function revalidatePlanConsumers() {
  import("next/cache")
    .then(({ revalidatePath }) => {
      if (typeof revalidatePath !== "function") return;
      revalidatePath("/");
      revalidatePath("/register");
      revalidatePath("/admin/plans");
      revalidatePath("/admin/subscriptions");
      revalidatePath("/dashboard/subscription");
    })
    .catch(() => {
      // Safe outside Next.js request context (e.g. unit tests / CLI scripts)
    });
}

export async function getPlanCatalogMetaMap() {
  const cfg = await getPlatformConfigRecord(PLAN_CATALOG_META_KEY, { byCode: {} });
  return cfg?.value?.byCode && typeof cfg.value.byCode === "object"
    ? cfg.value.byCode
    : {};
}

export async function savePlanCatalogMeta(planCode, metaPatch, updatedByUserId = null) {
  const code = String(planCode || "").trim().toUpperCase();
  if (!code) return null;
  const existingCfg = await getPlatformConfigRecord(PLAN_CATALOG_META_KEY, { byCode: {} });
  const byCode = {
    ...(existingCfg?.value?.byCode && typeof existingCfg.value.byCode === "object"
      ? existingCfg.value.byCode
      : {}),
  };
  const prev = byCode[code] && typeof byCode[code] === "object" ? byCode[code] : {};
  const nextMeta = {
    ...prev,
    ...metaPatch,
    updatedAt: new Date().toISOString(),
  };
  if (metaPatch?.trialConfig !== undefined) {
    nextMeta.trialConfig =
      metaPatch.trialConfig === null
        ? null
        : { ...(prev.trialConfig || {}), ...metaPatch.trialConfig };
  }
  if (metaPatch?.featureLimits !== undefined) {
    nextMeta.featureLimits = {
      ...(prev.featureLimits || {}),
      ...metaPatch.featureLimits,
    };
  }
  byCode[code] = nextMeta;

  await upsertPlatformConfigRecord({
    configKey: PLAN_CATALOG_META_KEY,
    category: "SAAS_CONFIG",
    value: { byCode },
    updatedByUserId,
  });
  return nextMeta;
}

export async function deletePlanCatalogMeta(planCode, updatedByUserId = null) {
  const code = String(planCode || "").trim().toUpperCase();
  if (!code) return;
  const existingCfg = await getPlatformConfigRecord(PLAN_CATALOG_META_KEY, { byCode: {} });
  const byCode = { ...(existingCfg?.value?.byCode || {}) };
  if (!(code in byCode)) return;
  delete byCode[code];
  await upsertPlatformConfigRecord({
    configKey: PLAN_CATALOG_META_KEY,
    category: "SAAS_CONFIG",
    value: { byCode },
    updatedByUserId,
  });
}

/**
 * Single authoritative source of truth for ALL SaaS subscription plans.
 * Reads live `subscription_plans` rows merged with `PLAN_CATALOG_META` and
 * platform GST configuration from `.env.local` / environment.
 */
export async function getAuthoritativePlans({
  includeInactive = false,
  landingOnly = false,
  category = null,
} = {}) {
  const [planRes, metaMap] = await Promise.all([
    executeAdminGraphql(Q_ALL_SUBSCRIPTION_PLANS, {}),
    getPlanCatalogMetaMap(),
  ]);
  const gstCfg = getPlatformGstConfig();
  const rawPlans = Array.isArray(planRes?.subscriptionPlans)
    ? planRes.subscriptionPlans
    : [];

  let unified = rawPlans.map((p) => {
    const code = String(p.code || "").trim().toUpperCase();
    return normalizeUnifiedPlan(p, metaMap[code] || null, {
      defaultGstRate: gstCfg.gstRate,
      supplierState: gstCfg.state,
      supplierGstin: gstCfg.gstin,
    });
  });

  if (!includeInactive) {
    unified = unified.filter((p) => p.isActive);
  }
  if (landingOnly) {
    unified = unified.filter((p) => p.isActive && p.showOnLanding);
  }
  if (category) {
    const cat = String(category).trim().toUpperCase();
    unified = unified.filter((p) => p.category === cat);
  }

  return sortUnifiedPlans(unified);
}

/**
 * Returns sanitized public plan payload safe for unauthenticated landing page
 * and registration page consumption.
 */
export async function getPublicPlansPayload({ landingOnly = false } = {}) {
  const plans = await getAuthoritativePlans({ includeInactive: false, landingOnly });
  const gstCfg = getPlatformGstConfig();
  const sanitize = (p) => ({
    id: p.id,
    code: p.code,
    name: p.name,
    headline: p.headline,
    tagline: p.tagline,
    shortDescription: p.shortDescription,
    detailedDescription: p.detailedDescription,
    category: p.category,
    billingCycle: p.billingCycle,
    isTrial: p.isTrial,
    price: p.price,
    monthlyPrice: p.monthlyPrice,
    annualPrice: p.annualPrice,
    currency: p.currency,
    validityDays: p.validityDays,
    gstRate: p.gstRate,
    gstInclusive: p.gstInclusive,
    gstBreakdown: p.gstBreakdown,
    annualGstBreakdown: p.annualGstBreakdown,
    sortOrder: p.sortOrder,
    isFeatured: p.isFeatured,
    maxBranches: p.maxBranches,
    maxUsers: p.maxUsers,
    maxEmployees: p.maxEmployees,
    maxCustomers: p.maxCustomers,
    featureLimits: p.featureLimits,
    trialConfig: p.trialConfig,
    limits: p.limits,
    features: p.features,
    featureLabels: p.featureLabels,
  });

  const all = plans.map(sanitize);
  const trialPlans = all.filter((p) => p.category === "TRIAL");
  const paidMonthlyPlans = all.filter(
    (p) => p.category === "PAID" && p.billingCycle === "MONTHLY"
  );
  const paidYearlyPlans = all.filter(
    (p) => p.category === "PAID" && p.billingCycle === "YEARLY"
  );

  return {
    plans: all,
    trialPlans,
    paidMonthlyPlans,
    paidYearlyPlans,
    gstInfo: {
      configured: gstCfg.configured,
      gstRate: gstCfg.gstRate,
      supplierState: gstCfg.state,
      sacCode: gstCfg.sacCode,
    },
  };
}
