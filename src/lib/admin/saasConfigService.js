import { invalidInput, validateBooleans } from "@/lib/admin/inputValidation";
import { isValidEmail } from "@/lib/auth/config";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { recordPlatformAudit } from "@/lib/admin/service";
import { EMAIL_TEMPLATE_NAMES, renderEmailTemplate } from "@/lib/email/templates";
import { SUPPORTED_LANGUAGES, DEFAULT_LANGUAGE } from "@/lib/i18n/config";
import { isValidUuid } from "@/lib/branch/service";
import {
  getPlatformConfigRecord,
  upsertPlatformConfigRecord,
} from "@/lib/admin/platformConfigStore";

const DEFAULT_FEATURE_CATALOG = [
  { key: "POS_BILLING", name: "POS Billing & Invoices", description: "Counter billing, receipts, and GST invoices.", plans: ["FREE", "BASIC", "PREMIUM", "GOLD"] },
  { key: "ONLINE_SHOP", name: "Online Storefront", description: "Public e-commerce storefront and online orders.", plans: ["BASIC", "PREMIUM", "GOLD"] },
  { key: "INVENTORY_TRANSFERS", name: "Inter-Branch Transfers", description: "Stock movement and transfers between branches.", plans: ["PREMIUM", "GOLD"] },
  { key: "GST_COMPLIANCE", name: "Advanced GST Suite", description: "GSTR summaries, HSN/SAC, ITC & reconciliation.", plans: ["BASIC", "PREMIUM", "GOLD"] },
  { key: "LOYALTY_OFFERS", name: "Loyalty & Promotions", description: "Customer points, segments, and promotional offers.", plans: ["PREMIUM", "GOLD"] },
  { key: "CUSTOM_DOMAINS", name: "Custom Store Domains", description: "Attach verified custom hostnames to online shops.", plans: ["GOLD"] },
  { key: "WHATSAPP_NOTIFICATIONS", name: "WhatsApp Business Notifications", description: "Cloud API templates, order/payment alerts, invoices, and delivery tracking.", plans: ["BASIC", "PREMIUM", "GOLD"] },
  { key: "MESSAGING_AUTOMATION", name: "Automated Messaging Workflows", description: "Daily sales summaries, reservation expiry alerts, and Khata reminders.", plans: ["PREMIUM", "GOLD"] },
  { key: "KHATA_LEDGER", name: "Digital Khata & Credit Ledger", description: "Customer credit accounts, Pay Later POS sales, aging reports, and statements.", plans: ["BASIC", "PREMIUM", "GOLD"] },
  { key: "STORE_PICKUP_RESERVATION", name: "Store Pickup & Reservations", description: "In-store product reservations, branch stock hold, OTP/QR pickup, and POS conversion (no home delivery).", plans: ["FREE", "BASIC", "PREMIUM", "GOLD"] },
  { key: "LOYALTY_WALLET_SUITE", name: "Loyalty, Wallet, Gift Cards & Referrals", description: "Membership tiers, monetary/promo wallets, gift cards, and referral tracking.", plans: ["PREMIUM", "GOLD"] },
  { key: "ADVANCED_ACCOUNTING_ERP", name: "Advanced Accounting & ERP", description: "Chart of Accounts, double-entry journals, P&L, Balance Sheet, Tally/Zoho exports.", plans: ["GOLD"] },
  { key: "AI_INTELLIGENCE_ASSISTANT", name: "AI Inventory & Sales Assistant", description: "AI demand forecasting, smart reorder suggestions, and natural language Q&A.", plans: ["PREMIUM", "GOLD"] },
  { key: "HR_PAYROLL_SUITE", name: "HR, Attendance, Shifts & Payroll", description: "Check-in/out, shifts, leaves, salaries, payslip PDFs, and POS cash drawers.", plans: ["PREMIUM", "GOLD"] },
  { key: "B2B_WHOLESALE_PORTAL", name: "B2B Wholesale & Dealer Portal", description: "Wholesale pricing, MOQ, dealer accounts, quotations, and bulk pickup orders.", plans: ["GOLD"] },
  { key: "AI_CONTENT_GENERATOR", name: "AI Multi-Language Content Studio", description: "Product/storefront copy, SEO, and translations in 6 project languages.", plans: ["PREMIUM", "GOLD"] },
  { key: "MERCHANT_INTEGRATED_PAYMENTS", name: "Merchant Integrated Payments", description: "Connect business-owned payment gateways in Integrated Mode alongside Manual Mode.", plans: ["FREE", "BASIC", "PREMIUM", "GOLD"] },
  { key: "DYNAMIC_UPI_QR", name: "Dynamic UPI QR Billing", description: "Generate amount-specific dynamic UPI QR codes with automated payment verification.", plans: ["FREE", "BASIC", "PREMIUM", "GOLD"] },
  { key: "CARD_TERMINAL_INTEGRATION", name: "Card Terminal Integration", description: "Map physical EDC card terminals to billing counters for Debit/Credit Card billing.", plans: ["FREE", "BASIC", "PREMIUM", "GOLD"] },
];

// ---------------------------------------------------------------------------
// 2. Feature Management (Plan matrix + Business overrides)
// ---------------------------------------------------------------------------

export async function getFeatureManagement() {
  const [cfg, bizData, planData] = await Promise.all([
    getPlatformConfigRecord("FEATURE_CATALOG", { features: DEFAULT_FEATURE_CATALOG, businessOverrides: {} }),
    executeAdminGraphql(`query { businesses { id name status } }`, {}),
    executeAdminGraphql(`query { subscriptionPlans { code name isActive } }`, {}),
  ]);

  return {
    features: Array.isArray(cfg.value?.features) ? cfg.value.features : DEFAULT_FEATURE_CATALOG,
    businessOverrides: cfg.value?.businessOverrides || {},
    businesses: (bizData?.businesses || []).filter((b) => b.status !== "ARCHIVED").sort((a, b) => a.name.localeCompare(b.name)),
    plans: planData?.subscriptionPlans || [],
    version: cfg.version || 0,
    updatedAt: cfg.updatedAt,
  };
}

export async function updateFeatureManagement(session, body) {
  const current = await getFeatureManagement();
  let nextFeatures = current.features;
  let nextOverrides = { ...current.businessOverrides };

  if (body?.mode === "TOGGLE_PLAN_FEATURE") {
    const featureKey = String(body.featureKey || "").toUpperCase();
    const planCode = String(body.planCode || "").toUpperCase();
    if (typeof body.enabled !== "boolean") return invalidInput("enabled must be a boolean.");
    const enabled = body.enabled;
    nextFeatures = current.features.map((f) => {
      if (f.key !== featureKey) return f;
      const set = new Set((f.plans || []).map((p) => String(p).toUpperCase()));
      if (enabled) set.add(planCode);
      else set.delete(planCode);
      return { ...f, plans: Array.from(set) };
    });
  } else if (body?.mode === "BUSINESS_OVERRIDE") {
    const businessId = String(body.businessId || "");
    const featureKey = String(body.featureKey || "").toUpperCase();
    if (!isValidUuid(businessId)) {
      return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid businessId." };
    }
    if (!nextOverrides[businessId]) nextOverrides[businessId] = {};
    if (body.state === "INHERIT") delete nextOverrides[businessId][featureKey];
    else nextOverrides[businessId][featureKey] = body.state === "ENABLED";
  } else {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Unsupported feature update mode." };
  }

  await upsertPlatformConfigRecord({
    configKey: "FEATURE_CATALOG",
    category: "SAAS_CONFIG",
    value: { features: nextFeatures, businessOverrides: nextOverrides },
    updatedByUserId: session.user.id,
  });

  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: "FEATURE_CONFIG_UPDATED",
    targetType: "FEATURE_FLAG",
    targetId: body.businessId || null,
    summary: `Updated feature configuration (${body.featureKey || "catalog"})`,
    metadata: body,
  });

  return { ok: true, ...(await getFeatureManagement()) };
}

/**
 * Authoritative server-side feature check usable by any backend API route.
 */
export async function isPlatformFeatureEnabledForBusiness(businessId, planCode, featureKey) {
  const normalizedPlan = String(planCode || "FREE").trim().toUpperCase();
  const normalizedFeature = String(featureKey || "").trim().toUpperCase();

  const cfg = await getPlatformConfigRecord("FEATURE_CATALOG", {
    features: DEFAULT_FEATURE_CATALOG,
    businessOverrides: {},
  });
  const override = cfg.value?.businessOverrides?.[businessId]?.[normalizedFeature];
  if (typeof override === "boolean") return override;

  // Check the plan's own configured featuresJson in subscriptionPlans (synced from Plan Builder)
  try {
    const planData = await executeAdminGraphql(
      `query GetPlanFeatures($code: String!) {
        subscriptionPlans(where: { code: { eq: $code } }, limit: 1) {
          code
          featuresJson
        }
      }`,
      { code: normalizedPlan }
    );
    const dbPlan = planData?.subscriptionPlans?.[0];
    if (dbPlan?.featuresJson) {
      let parsed = [];
      try {
        const json = JSON.parse(dbPlan.featuresJson);
        parsed = Array.isArray(json) ? json : [];
      } catch {
        parsed = String(dbPlan.featuresJson).split(/[\r\n,]+/);
      }
      const hasFeature = parsed.some((f) => String(f || "").trim().toUpperCase() === normalizedFeature);
      if (hasFeature) return true;
    }
  } catch {
    // Fall back to FEATURE_CATALOG if plan lookup fails
  }

  const feature = (cfg.value?.features || DEFAULT_FEATURE_CATALOG).find((f) => f.key === normalizedFeature);
  if (!feature) return true;
  const planSet = new Set((feature.plans || []).map((p) => String(p).trim().toUpperCase()));
  if (planSet.has(normalizedPlan)) return true;

  // Support custom/priced plan variants like GOLD_5150, BASIC_299, PREMIUM_999
  const baseTier = normalizedPlan.split("_")[0];
  return Boolean(baseTier && planSet.has(baseTier));
}

// ---------------------------------------------------------------------------
// 3. Usage & Limits Management
// ---------------------------------------------------------------------------

export async function getUsageAndLimitsOverview() {
  const [policyCfg, data] = await Promise.all([
    getPlatformConfigRecord("USAGE_LIMITS_POLICY", {
      warningThresholdPercent: 80,
      defaultMaxProducts: 5000,
      defaultStorageMb: 500,
      enforceHardLimits: true,
    }),
    executeAdminGraphql(
      `query GetUsageAndLimits {
        businesses(limit: 500) { id name slug status }
        branches(limit: 500) { id businessId isActive }
        businessMemberships(limit: 500) { id businessId isActive }
        products(limit: 500) { id businessId isActive }
        customers(limit: 500) { id businessId }
        businessSubscriptions(limit: 500, orderBy: [{ createdAt: DESC }]) { id businessId planCode status maxBranches maxUsers createdAt }
        subscriptionPlans(limit: 200) { code name maxBranches maxEmployees maxCustomers }
      }`,
      {}
    ),
  ]);

  const policy = policyCfg.value || {};
  const threshold = Number(policy.warningThresholdPercent ?? 80);
  const planMap = new Map((data?.subscriptionPlans || []).map((p) => [p.code, p]));
  const latestSub = new Map();
  for (const s of [...(data?.businessSubscriptions || [])].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))) {
    if (!latestSub.has(s.businessId)) latestSub.set(s.businessId, s);
  }

  const countBy = (arr, filterFn) => {
    const map = new Map();
    for (const item of arr || []) {
      if (filterFn && !filterFn(item)) continue;
      map.set(item.businessId, (map.get(item.businessId) || 0) + 1);
    }
    return map;
  };
  const brCount = countBy(data?.branches, (b) => b.isActive);
  const empCount = countBy(data?.businessMemberships, (m) => m.isActive);
  const prodCount = countBy(data?.products, (p) => p.isActive);
  const custCount = countBy(data?.customers);

  const normLimit = (v) => {
    const n = Number(v);
    return !Number.isFinite(n) || n <= 0 || n >= 999999 ? null : n;
  };
  const calcPct = (used, max) => (max ? Math.min(100, Math.round((used / max) * 100)) : 0);

  const tenants = (data?.businesses || [])
    .filter((b) => b.status !== "ARCHIVED")
    .map((b) => {
      const sub = latestSub.get(b.id);
      const plan = planMap.get(sub?.planCode || "FREE");
      const branches = brCount.get(b.id) || 0;
      const maxBranches = normLimit(sub?.maxBranches ?? plan?.maxBranches);
      const users = empCount.get(b.id) || 0;
      const maxUsers = normLimit(sub?.maxUsers ?? plan?.maxEmployees);
      const customers = custCount.get(b.id) || 0;
      const maxCustomers = normLimit(plan?.maxCustomers);
      const products = prodCount.get(b.id) || 0;
      const maxProducts = normLimit(policy.defaultMaxProducts);

      const warnings = [];
      if (maxBranches && calcPct(branches, maxBranches) >= threshold) warnings.push("Branches near/at limit");
      if (maxUsers && calcPct(users, maxUsers) >= threshold) warnings.push("Staff near/at limit");
      if (maxCustomers && calcPct(customers, maxCustomers) >= threshold) warnings.push("Customers near/at limit");
      if (maxProducts && calcPct(products, maxProducts) >= threshold) warnings.push("Products near/at limit");

      return {
        businessId: b.id,
        businessName: b.name,
        planCode: sub?.planCode || "FREE",
        branches, maxBranches,
        users, maxUsers,
        customers, maxCustomers,
        products, maxProducts,
        warnings,
      };
    });

  return {
    policy,
    tenants,
    warningCount: tenants.filter((t) => t.warnings.length > 0).length,
    version: policyCfg.version || 0,
  };
}

export async function updateUsageLimitsPolicy(session, body) {
  const invalid = validateBooleans(body, ["enforceHardLimits"]);
  if (invalid) return invalid;
  const warningThresholdPercent = body?.warningThresholdPercent;
  if (!Number.isFinite(warningThresholdPercent) || warningThresholdPercent < 0 || warningThresholdPercent > 100) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Warning threshold must be between 0 and 100." };
  }
  const { value: current } = await getPlatformConfigRecord("USAGE_LIMITS_POLICY", {});
  const defaultMaxProducts = Math.max(10, Number(body?.defaultMaxProducts ?? current?.defaultMaxProducts) || 5000);
  const defaultStorageMb = Math.max(50, Number(body?.defaultStorageMb ?? current?.defaultStorageMb) || 500);
  const enforceHardLimits = Boolean(body?.enforceHardLimits ?? current?.enforceHardLimits ?? true);

  const value = { warningThresholdPercent, defaultMaxProducts, defaultStorageMb, enforceHardLimits };
  await upsertPlatformConfigRecord({
    configKey: "USAGE_LIMITS_POLICY",
    category: "SAAS_CONFIG",
    value,
    updatedByUserId: session.user.id,
  });
  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: "USAGE_POLICY_UPDATED",
    targetType: "PLATFORM_CONFIG",
    summary: `Updated usage limits policy (warn ${warningThresholdPercent}%, max products ${defaultMaxProducts})`,
    metadata: value,
  });
  return { ok: true, ...(await getUsageAndLimitsOverview()) };
}

// ---------------------------------------------------------------------------
// 4. Global Platform Settings
// ---------------------------------------------------------------------------

const DEFAULT_GLOBAL_SETTINGS = {
  platformName: "Vaniga Valagam",
  tagline: "Multi-Tenant Retail & Commerce SaaS",
  supportEmail: process.env.SUPPORT_EMAIL || "",
  supportPhone: process.env.SUPPORT_PHONE || "",
  supportWhatsapp: process.env.SUPPORT_WHATSAPP || "",
  supportWebsite: process.env.NEXT_PUBLIC_APP_URL || "",
  supportHours: "",
  supportDescription: "",
  allowPublicRegistration: true,
  requireEmailVerification: String(process.env.SUBSCRIPTION_REQUIRE_VERIFIED_EMAIL || "").toLowerCase() === "true",
  requireAdminApprovalForNewBusinesses: false,
  defaultTrialDays: 14,
  primaryBrandColor: "#236B50",
  maintenanceNotice: "",
};

export async function getGlobalPlatformSettings() {
  const cfg = await getPlatformConfigRecord("GLOBAL_SETTINGS", DEFAULT_GLOBAL_SETTINGS);
  return { settings: { ...DEFAULT_GLOBAL_SETTINGS, ...(cfg.value || {}) }, version: cfg.version || 0, updatedAt: cfg.updatedAt };
}

export async function updateGlobalPlatformSettings(session, body) {
  const invalid = validateBooleans(body, ["allowPublicRegistration", "requireEmailVerification", "requireAdminApprovalForNewBusinesses"]);
  if (invalid) return invalid;
  if (body?.supportEmail !== undefined && (typeof body.supportEmail !== "string" ||
      body.supportEmail.trim().length > 120 || !isValidEmail(body.supportEmail.trim()))) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Enter a valid support email." };
  }
  const current = await getGlobalPlatformSettings();
  const next = {
    platformName: String(body?.platformName ?? current.settings.platformName).trim().slice(0, 80) || "Vaniga Valagam",
    tagline: String(body?.tagline ?? current.settings.tagline).trim().slice(0, 160),
    supportEmail: String(body?.supportEmail ?? current.settings.supportEmail).trim().slice(0, 120),
    supportPhone: String(body?.supportPhone ?? current.settings.supportPhone).trim().slice(0, 40),
    supportWhatsapp: String(body?.supportWhatsapp ?? current.settings.supportWhatsapp).trim().slice(0, 40),
    supportWebsite: String(body?.supportWebsite ?? current.settings.supportWebsite).trim().slice(0, 200),
    supportHours: String(body?.supportHours ?? current.settings.supportHours).trim().slice(0, 120),
    supportDescription: String(body?.supportDescription ?? current.settings.supportDescription).trim().slice(0, 240),
    allowPublicRegistration: Boolean(body?.allowPublicRegistration ?? current.settings.allowPublicRegistration),
    requireEmailVerification: Boolean(body?.requireEmailVerification ?? current.settings.requireEmailVerification),
    requireAdminApprovalForNewBusinesses: Boolean(body?.requireAdminApprovalForNewBusinesses ?? current.settings.requireAdminApprovalForNewBusinesses),
    defaultTrialDays: Math.max(0, Math.min(90, Number(body?.defaultTrialDays ?? current.settings.defaultTrialDays) || 14)),
    primaryBrandColor: /^#[0-9a-fA-F]{6}$/.test(String(body?.primaryBrandColor || "")) ? body.primaryBrandColor : current.settings.primaryBrandColor,
    maintenanceNotice: String(body?.maintenanceNotice ?? current.settings.maintenanceNotice).trim().slice(0, 300),
  };

  await upsertPlatformConfigRecord({
    configKey: "GLOBAL_SETTINGS",
    category: "SAAS_CONFIG",
    value: next,
    updatedByUserId: session.user.id,
  });
  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: "GLOBAL_SETTINGS_UPDATED",
    targetType: "PLATFORM_CONFIG",
    summary: `Updated global platform settings for "${next.platformName}"`,
  });
  return { ok: true, ...(await getGlobalPlatformSettings()) };
}

// ---------------------------------------------------------------------------
// 5. Notification Templates (DB + Version History)
// ---------------------------------------------------------------------------

async function ensureSeedTemplates() {
  const existing = await executeAdminGraphql(
    `query { notificationTemplates(limit: 200) { id templateKey channel name subject bodyHtml bodyText variablesJson version isActive updatedAt } }`,
    {}
  );
  const rows = existing?.notificationTemplates || [];
  if (rows.length > 0) return rows;

  for (const key of EMAIL_TEMPLATE_NAMES) {
    try {
      const sample = renderEmailTemplate(key, {
        ownerName: "{{ownerName}}",
        businessName: "{{businessName}}",
        planName: "{{planName}}",
        trialEndsAt: "{{trialEndsAt}}",
      });
      await executeAdminGraphql(
        `mutation SeedNotifTemplate($templateKey: String!, $name: String!, $subject: String!, $bodyHtml: String!, $bodyText: String!, $variablesJson: String) {
          notificationTemplate_insert(data: {
            templateKey: $templateKey, channel: "EMAIL", name: $name, subject: $subject,
            bodyHtml: $bodyHtml, bodyText: $bodyText, variablesJson: $variablesJson, version: 1, isActive: true
          })
        }`,
        {
          templateKey: key,
          name: key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
          subject: sample.subject || key,
          bodyHtml: sample.html || "<p>Hello {{ownerName}}</p>",
          bodyText: sample.text || "Hello {{ownerName}}",
          variablesJson: JSON.stringify(["ownerName", "businessName", "planName", "trialEndsAt", "appUrl", "supportEmail"]),
        }
      );
    } catch {
      // ignore seed races
    }
  }
  const refreshed = await executeAdminGraphql(
    `query { notificationTemplates(limit: 200) { id templateKey channel name subject bodyHtml bodyText variablesJson version isActive updatedAt } }`,
    {}
  );
  return refreshed?.notificationTemplates || [];
}

export async function listNotificationTemplates() {
  const templates = await ensureSeedTemplates();
  const versionsData = await executeAdminGraphql(
    `query { notificationTemplateVersions(orderBy: [{ createdAt: DESC }], limit: 100) { id templateId version subject createdAt } }`,
    {}
  );
  const verMap = new Map();
  for (const v of versionsData?.notificationTemplateVersions || []) {
    if (!verMap.has(v.templateId)) verMap.set(v.templateId, []);
    verMap.get(v.templateId).push(v);
  }
  return {
    templates: templates.map((t) => ({
      ...t,
      variables: (() => { try { return JSON.parse(t.variablesJson || "[]"); } catch { return []; } })(),
      history: verMap.get(t.id) || [],
    })).sort((a, b) => a.name.localeCompare(b.name)),
  };
}

export async function updateNotificationTemplate(session, templateId, body) {
  const invalid = validateBooleans(body, ["isActive"]);
  if (invalid) return invalid;
  if (!isValidUuid(templateId)) return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid templateId." };
  const data = await executeAdminGraphql(
    `query GetTpl($id: UUID!) { notificationTemplate(id: $id) { id templateKey name subject bodyHtml bodyText version isActive } }`,
    { id: templateId }
  );
  const tpl = data?.notificationTemplate;
  if (!tpl) return { ok: false, status: 404, code: "NOT_FOUND", message: "Template not found." };

  const subject = String(body?.subject ?? tpl.subject).trim().slice(0, 255);
  const bodyHtml = String(body?.bodyHtml ?? tpl.bodyHtml);
  const bodyText = String(body?.bodyText ?? tpl.bodyText);
  const isActive = body?.isActive !== undefined ? Boolean(body.isActive) : tpl.isActive;
  if (!subject || (!bodyText.trim() && !bodyHtml.replace(/<[^>]*>|&nbsp;/gi, "").trim())) {
    return invalidInput("A subject and at least one non-empty message body are required.");
  }
  const nextVersion = Number(tpl.version || 1) + 1;

  // Save prior version into immutable history
  await executeAdminGraphql(
    `mutation SaveTplVersion($templateId: UUID!, $version: Int!, $subject: String!, $bodyHtml: String!, $bodyText: String!, $updatedByUserId: UUID) {
      notificationTemplateVersion_insert(data: { templateId: $templateId, version: $version, subject: $subject, bodyHtml: $bodyHtml, bodyText: $bodyText, updatedByUserId: $updatedByUserId })
    }`,
    { templateId, version: tpl.version || 1, subject: tpl.subject, bodyHtml: tpl.bodyHtml, bodyText: tpl.bodyText, updatedByUserId: session.user.id }
  );

  await executeAdminGraphql(
    `mutation UpdateTpl($id: UUID!, $subject: String!, $bodyHtml: String!, $bodyText: String!, $isActive: Boolean!, $version: Int!, $updatedByUserId: UUID, $updatedAt: Timestamp!) {
      notificationTemplate_update(id: $id, data: { subject: $subject, bodyHtml: $bodyHtml, bodyText: $bodyText, isActive: $isActive, version: $version, updatedByUserId: $updatedByUserId, updatedAt: $updatedAt })
    }`,
    { id: templateId, subject, bodyHtml, bodyText, isActive, version: nextVersion, updatedByUserId: session.user.id, updatedAt: new Date().toISOString() }
  );

  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: "NOTIFICATION_TEMPLATE_UPDATED",
    targetType: "TEMPLATE",
    targetId: templateId,
    summary: `Updated notification template "${tpl.name}" to v${nextVersion}`,
  });

  return { ok: true, ...(await listNotificationTemplates()) };
}

// ---------------------------------------------------------------------------
// 6. Localization Management
// ---------------------------------------------------------------------------

export async function getLocalizationSettings() {
  const defaults = {
    defaultLanguage: DEFAULT_LANGUAGE,
    enabledLanguages: SUPPORTED_LANGUAGES.map((l) => l.code),
    defaultCurrency: "INR",
    dateFormat: "DD MMM YYYY",
    timezone: "Asia/Kolkata",
  };
  const cfg = await getPlatformConfigRecord("LOCALIZATION_SETTINGS", defaults);
  return {
    settings: { ...defaults, ...(cfg.value || {}) },
    supportedLanguages: SUPPORTED_LANGUAGES,
    supportedCurrencies: ["INR", "USD", "EUR", "GBP", "AED", "SGD"],
    version: cfg.version || 0,
    updatedAt: cfg.updatedAt,
    note: "Platform defaults apply to new sessions/registrations only and never overwrite existing business or user preferences.",
  };
}

export async function updateLocalizationSettings(session, body) {
  const fields = ["enabledLanguages", "defaultLanguage", "defaultCurrency", "dateFormat", "timezone"];
  if (!fields.some((key) => body?.[key] != null && String(body[key]).trim())) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Provide at least one localization setting." };
  }
  const { settings, supportedCurrencies } = await getLocalizationSettings();
  const currency = String(body?.defaultCurrency ?? settings.defaultCurrency).trim().toUpperCase();
  if (!supportedCurrencies.includes(currency)) return invalidInput("Unsupported default currency.");
  body = { ...settings, ...body };
  const validCodes = new Set(SUPPORTED_LANGUAGES.map((l) => l.code));
  const enabled = Array.isArray(body?.enabledLanguages)
    ? body.enabledLanguages.filter((c) => validCodes.has(c))
    : Array.from(validCodes);
  if (enabled.length === 0) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "At least one language must remain enabled." };
  }
  const defaultLanguage = validCodes.has(body?.defaultLanguage) && enabled.includes(body.defaultLanguage)
    ? body.defaultLanguage
    : enabled[0];
  const value = {
    defaultLanguage,
    enabledLanguages: enabled,
    defaultCurrency: currency,
    dateFormat: String(body?.dateFormat || "DD MMM YYYY").slice(0, 30),
    timezone: String(body?.timezone || "Asia/Kolkata").slice(0, 60),
  };

  await upsertPlatformConfigRecord({
    configKey: "LOCALIZATION_SETTINGS",
    category: "SAAS_CONFIG",
    value,
    updatedByUserId: session.user.id,
  });
  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: "LOCALIZATION_UPDATED",
    targetType: "PLATFORM_CONFIG",
    summary: `Updated platform localization defaults (${defaultLanguage}, ${value.defaultCurrency})`,
  });

  return { ok: true, ...(await getLocalizationSettings()) };
}
