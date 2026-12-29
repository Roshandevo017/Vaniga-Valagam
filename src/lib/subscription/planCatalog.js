import {
  extractInclusivePaise,
  fromPaise,
  percentOfPaise,
  round2,
  splitCgstSgstPaise,
  toPaise,
} from "@/lib/gst/gst-rounding";
import { determinePlaceOfSupply } from "@/lib/gst/gst-place-of-supply";

export const PLAN_CATEGORIES = ["TRIAL", "PAID"];
export const PLAN_BILLING_CYCLES = ["TRIAL", "MONTHLY", "YEARLY"];
export const PLAN_CATALOG_META_KEY = "PLAN_CATALOG_META";
export const UNLIMITED_LIMIT_VALUE = 999999;

/**
 * Authoritative categorized feature catalog used by Plan Builder,
 * Landing Page pricing cards, Registration, and server-side entitlement checks.
 * Preserves every existing feature key already used in Vaniga Valagam.
 */
export const FEATURE_CATEGORIES = [
  { key: "BUSINESS_MANAGEMENT", name: "Business Management", sortOrder: 10 },
  { key: "PRODUCTS_INVENTORY", name: "Products & Inventory", sortOrder: 20 },
  { key: "SALES_COMMERCE", name: "Sales & Commerce", sortOrder: 30 },
  { key: "FINANCE", name: "Finance", sortOrder: 40 },
  { key: "STAFF_OPERATIONS", name: "Staff & Operations", sortOrder: 50 },
  { key: "MARKETING_CRM", name: "Marketing & CRM", sortOrder: 60 },
  { key: "ANALYTICS_AI", name: "Analytics & AI", sortOrder: 70 },
  { key: "SUPPORT_INTEGRATIONS", name: "Support & Integrations", sortOrder: 80 },
];

export const STRUCTURED_FEATURE_CATALOG = [
  // Business Management
  { key: "BUSINESS_PROFILE", name: "Business profile management", description: "Configure business profile, branding, address, and GST details.", category: "BUSINESS_MANAGEMENT", sortOrder: 11, defaultPlans: ["FREE", "BASIC", "PREMIUM", "GOLD"] },
  { key: "MULTI_BRANCH", name: "Multiple branches", description: "Create and manage multiple store branches under one business.", category: "BUSINESS_MANAGEMENT", sortOrder: 12, defaultPlans: ["BASIC", "PREMIUM", "GOLD"], limitKey: "maxBranches" },
  { key: "MULTI_BUSINESS", name: "Multi-business management", description: "Manage multiple distinct businesses from one owner account.", category: "BUSINESS_MANAGEMENT", sortOrder: 13, defaultPlans: ["PREMIUM", "GOLD"], limitKey: "maxBusinesses" },
  { key: "BUSINESS_VERIFICATION", name: "Business verification", description: "Priority business KYC and verification badge support.", category: "BUSINESS_MANAGEMENT", sortOrder: 14, defaultPlans: ["BASIC", "PREMIUM", "GOLD"] },

  // Products & Inventory
  { key: "PRODUCT_MANAGEMENT", name: "Product management", description: "Manage product catalog, SKU, categories, and pricing.", category: "PRODUCTS_INVENTORY", sortOrder: 21, defaultPlans: ["FREE", "BASIC", "PREMIUM", "GOLD"], limitKey: "maxProducts" },
  { key: "PRODUCT_VARIANTS", name: "Product variants", description: "Support size, color, pack, and custom SKU variants.", category: "PRODUCTS_INVENTORY", sortOrder: 22, defaultPlans: ["BASIC", "PREMIUM", "GOLD"] },
  { key: "INVENTORY_MANAGEMENT", name: "Inventory management", description: "Real-time branch stock tracking and immutable movement ledger.", category: "PRODUCTS_INVENTORY", sortOrder: 23, defaultPlans: ["FREE", "BASIC", "PREMIUM", "GOLD"] },
  { key: "INVENTORY_TRANSFERS", name: "Inter-branch stock transfers", description: "Atomic stock transfers and confirmations between branches.", category: "PRODUCTS_INVENTORY", sortOrder: 24, defaultPlans: ["PREMIUM", "GOLD"] },
  { key: "STOCK_ALERTS", name: "Stock alerts", description: "Low-stock threshold alerts and reorder notifications.", category: "PRODUCTS_INVENTORY", sortOrder: 25, defaultPlans: ["BASIC", "PREMIUM", "GOLD"] },
  { key: "PURCHASE_MANAGEMENT", name: "Purchase management", description: "Suppliers, purchase orders, receiving, and supplier payments.", category: "PRODUCTS_INVENTORY", sortOrder: 26, defaultPlans: ["BASIC", "PREMIUM", "GOLD"] },

  // Sales & Commerce
  { key: "POS_BILLING", name: "POS billing & counter checkout", description: "Fast counter billing, receipts, split payments, and GST invoices.", category: "SALES_COMMERCE", sortOrder: 31, defaultPlans: ["FREE", "BASIC", "PREMIUM", "GOLD"] },
  { key: "ONLINE_SHOP", name: "Online storefront", description: "Public branded e-commerce storefront and online orders.", category: "SALES_COMMERCE", sortOrder: 32, defaultPlans: ["BASIC", "PREMIUM", "GOLD"] },
  { key: "STORE_PICKUP_RESERVATION", name: "Store pickup & reservations", description: "In-store product reservations, branch stock hold, and OTP/QR pickup.", category: "SALES_COMMERCE", sortOrder: 33, defaultPlans: ["FREE", "BASIC", "PREMIUM", "GOLD"] },
  { key: "ORDERS_MANAGEMENT", name: "Orders management", description: "Manage counter, phone, pickup, and online orders.", category: "SALES_COMMERCE", sortOrder: 34, defaultPlans: ["FREE", "BASIC", "PREMIUM", "GOLD"], limitKey: "maxMonthlyOrders" },
  { key: "CUSTOMER_MANAGEMENT", name: "Customer management", description: "Customer directory, profiles, segments, and purchase history.", category: "SALES_COMMERCE", sortOrder: 35, defaultPlans: ["FREE", "BASIC", "PREMIUM", "GOLD"], limitKey: "maxCustomers" },
  { key: "INVOICES_QUOTATIONS", name: "Invoices and quotations", description: "1:1 GST tax invoices, PDF receipts, and quotations.", category: "SALES_COMMERCE", sortOrder: 36, defaultPlans: ["FREE", "BASIC", "PREMIUM", "GOLD"] },
  { key: "PAYMENT_INTEGRATION", name: "Payment integration", description: "UPI, cards, bank, and online payment gateway tracking.", category: "SALES_COMMERCE", sortOrder: 37, defaultPlans: ["BASIC", "PREMIUM", "GOLD"] },
  { key: "B2B_WHOLESALE_PORTAL", name: "B2B wholesale & dealer portal", description: "Wholesale pricing, MOQ, dealer accounts, and bulk orders.", category: "SALES_COMMERCE", sortOrder: 38, defaultPlans: ["GOLD"] },

  // Finance
  { key: "INCOME_EXPENSE_TRACKING", name: "Income and expense tracking", description: "Record operating expenses, approvals, and cash flow.", category: "FINANCE", sortOrder: 41, defaultPlans: ["BASIC", "PREMIUM", "GOLD"] },
  { key: "KHATA_LEDGER", name: "Khata / ledger", description: "Customer credit accounts, Pay Later sales, and aging reports.", category: "FINANCE", sortOrder: 42, defaultPlans: ["BASIC", "PREMIUM", "GOLD"] },
  { key: "FINANCIAL_REPORTS", name: "Financial reports", description: "Profit & loss, balance summaries, and exportable statements.", category: "FINANCE", sortOrder: 43, defaultPlans: ["BASIC", "PREMIUM", "GOLD"] },
  { key: "GST_COMPLIANCE", name: "GST reports & compliance", description: "GSTR summaries, HSN/SAC, ITC ledger, and reconciliation.", category: "FINANCE", sortOrder: 44, defaultPlans: ["BASIC", "PREMIUM", "GOLD"] },
  { key: "ADVANCED_ACCOUNTING_ERP", name: "Advanced accounting & ERP", description: "Chart of Accounts, double-entry journals, Tally/Zoho exports.", category: "FINANCE", sortOrder: 45, defaultPlans: ["GOLD"] },

  // Staff & Operations
  { key: "STAFF_ACCOUNTS", name: "Staff accounts", description: "Invite and manage branch staff accounts.", category: "STAFF_OPERATIONS", sortOrder: 51, defaultPlans: ["FREE", "BASIC", "PREMIUM", "GOLD"], limitKey: "maxEmployees" },
  { key: "ROLE_PERMISSIONS", name: "Role-based permissions", description: "Granular least-privilege RBAC across modules and branches.", category: "STAFF_OPERATIONS", sortOrder: 52, defaultPlans: ["BASIC", "PREMIUM", "GOLD"] },
  { key: "ATTENDANCE_HR", name: "Attendance & shifts", description: "Staff check-in/out, shifts, and leave management.", category: "STAFF_OPERATIONS", sortOrder: 53, defaultPlans: ["PREMIUM", "GOLD"] },
  { key: "PAYROLL", name: "Payroll & payslips", description: "Salaries, deductions, and downloadable payslip PDFs.", category: "STAFF_OPERATIONS", sortOrder: 54, defaultPlans: ["PREMIUM", "GOLD"] },
  { key: "HR_PAYROLL_SUITE", name: "Full HR & payroll suite", description: "Combined attendance, shifts, leaves, payroll, and cash drawers.", category: "STAFF_OPERATIONS", sortOrder: 55, defaultPlans: ["PREMIUM", "GOLD"] },
  { key: "TASK_MANAGEMENT", name: "Task management", description: "Assign and track operational tasks across branches.", category: "STAFF_OPERATIONS", sortOrder: 56, defaultPlans: ["PREMIUM", "GOLD"] },

  // Marketing & CRM
  { key: "LOYALTY_OFFERS", name: "Customer loyalty & points", description: "Loyalty points, tiers, rewards, and redemption rules.", category: "MARKETING_CRM", sortOrder: 61, defaultPlans: ["PREMIUM", "GOLD"] },
  { key: "LOYALTY_WALLET_SUITE", name: "Wallet, gift cards & referrals", description: "Monetary/promo wallets, gift cards, and referral tracking.", category: "MARKETING_CRM", sortOrder: 62, defaultPlans: ["PREMIUM", "GOLD"] },
  { key: "OFFERS_COUPONS", name: "Offers and coupons", description: "Promotional discounts, coupon codes, and validity windows.", category: "MARKETING_CRM", sortOrder: 63, defaultPlans: ["BASIC", "PREMIUM", "GOLD"] },
  { key: "WHATSAPP_NOTIFICATIONS", name: "WhatsApp integration", description: "Cloud API templates, order/payment alerts, and invoices.", category: "MARKETING_CRM", sortOrder: 64, defaultPlans: ["BASIC", "PREMIUM", "GOLD"] },
  { key: "SMS_NOTIFICATIONS", name: "SMS notifications", description: "Configurable SMS alerts, reminders, and retry queues.", category: "MARKETING_CRM", sortOrder: 65, defaultPlans: ["BASIC", "PREMIUM", "GOLD"] },
  { key: "CAMPAIGNS", name: "Campaigns", description: "Targeted promotional campaigns for customer segments.", category: "MARKETING_CRM", sortOrder: 66, defaultPlans: ["PREMIUM", "GOLD"] },
  { key: "MESSAGING_AUTOMATION", name: "Automated messaging workflows", description: "Daily summaries, expiry alerts, and Khata reminders.", category: "MARKETING_CRM", sortOrder: 67, defaultPlans: ["PREMIUM", "GOLD"] },
  { key: "CUSTOMER_ANALYTICS", name: "Customer analytics", description: "VIP segmentation, repeat rate, and cohort insights.", category: "MARKETING_CRM", sortOrder: 68, defaultPlans: ["PREMIUM", "GOLD"] },

  // Analytics & AI
  { key: "BUSINESS_DASHBOARD", name: "Business dashboard", description: "Real-time sales, order, and branch KPI overview.", category: "ANALYTICS_AI", sortOrder: 71, defaultPlans: ["FREE", "BASIC", "PREMIUM", "GOLD"] },
  { key: "ADVANCED_ANALYTICS", name: "Advanced analytics", description: "Multi-branch comparisons, margins, and trend reporting.", category: "ANALYTICS_AI", sortOrder: 72, defaultPlans: ["PREMIUM", "GOLD"] },
  { key: "AI_INTELLIGENCE_ASSISTANT", name: "AI assistant", description: "Natural-language business assistant for insights and Q&A.", category: "ANALYTICS_AI", sortOrder: 73, defaultPlans: ["PREMIUM", "GOLD"], limitKey: "aiUsageLimit" },
  { key: "AI_REPORTS", name: "AI reports", description: "Automated AI-generated business and operational summaries.", category: "ANALYTICS_AI", sortOrder: 74, defaultPlans: ["PREMIUM", "GOLD"] },
  { key: "FORECASTING", name: "Demand forecasting", description: "AI inventory demand and smart reorder suggestions.", category: "ANALYTICS_AI", sortOrder: 75, defaultPlans: ["GOLD"] },
  { key: "AI_CONTENT_GENERATOR", name: "AI content studio", description: "Multi-language product and storefront copy generation.", category: "ANALYTICS_AI", sortOrder: 76, defaultPlans: ["PREMIUM", "GOLD"] },

  // Support & Integrations
  { key: "PRIORITY_SUPPORT", name: "Priority support", description: "Priority ticket routing and dedicated account assistance.", category: "SUPPORT_INTEGRATIONS", sortOrder: 81, defaultPlans: ["GOLD"] },
  { key: "API_ACCESS", name: "API access", description: "Programmatic API access for external systems.", category: "SUPPORT_INTEGRATIONS", sortOrder: 82, defaultPlans: ["GOLD"] },
  { key: "THIRD_PARTY_INTEGRATIONS", name: "Third-party integrations", description: "Webhooks, accounting exports, and external connectors.", category: "SUPPORT_INTEGRATIONS", sortOrder: 83, defaultPlans: ["PREMIUM", "GOLD"] },
  { key: "CUSTOM_DOMAINS", name: "Custom store domains", description: "Attach verified custom hostnames to online shops.", category: "SUPPORT_INTEGRATIONS", sortOrder: 84, defaultPlans: ["GOLD"] },
  { key: "DATA_EXPORT", name: "Data export", description: "CSV/PDF exports for catalog, sales, and financial records.", category: "SUPPORT_INTEGRATIONS", sortOrder: 85, defaultPlans: ["BASIC", "PREMIUM", "GOLD"] },
];

export const CONFIGURABLE_LIMIT_FIELDS = [
  { key: "maxBranches", label: "Maximum branches", defaultVal: 1, supportsUnlimited: true },
  { key: "maxEmployees", label: "Maximum staff", defaultVal: 2, supportsUnlimited: true },
  { key: "maxCustomers", label: "Maximum customers", defaultVal: 500, supportsUnlimited: true },
  { key: "maxProducts", label: "Maximum products", defaultVal: 5000, supportsUnlimited: true },
  { key: "maxMonthlyOrders", label: "Maximum monthly orders", defaultVal: 1000, supportsUnlimited: true },
  { key: "maxBusinesses", label: "Maximum businesses", defaultVal: 1, supportsUnlimited: true },
  { key: "aiUsageLimit", label: "AI usage allowance / mo", defaultVal: 100, supportsUnlimited: true },
  { key: "storageMb", label: "Storage allowance (MB)", defaultVal: 500, supportsUnlimited: true },
];

const FEATURE_META_MAP = new Map(STRUCTURED_FEATURE_CATALOG.map((f) => [f.key, f]));

export function getFeatureDisplayName(featureKeyOrLabel) {
  const raw = String(featureKeyOrLabel || "").trim();
  if (!raw) return "";
  const match = FEATURE_META_MAP.get(raw.toUpperCase());
  return match ? match.name : raw;
}

export function normalizePlanFeatures(input) {
  if (Array.isArray(input)) {
    return Array.from(new Set(input.map((s) => String(s ?? "").trim()).filter(Boolean)));
  }
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return Array.from(new Set(parsed.map((s) => String(s ?? "").trim()).filter(Boolean)));
        }
      } catch {
        // fall through
      }
    }
    return Array.from(
      new Set(
        trimmed
          .split(/[\r\n,]+/)
          .map((s) => s.trim())
          .filter(Boolean)
      )
    );
  }
  return [];
}

/**
 * Pure GST price calculation helper for plans, checkout previews, and invoices.
 * Reuses exact paise arithmetic and statutory place-of-supply rules.
 * Never hardcodes Tamil Nadu as the supplier location — reads supplierState/supplierGstin dynamically.
 */
export function calculatePlanGstBreakdown({
  price = 0,
  gstRate = null,
  gstInclusive = false,
  supplierState = null,
  supplierGstin = null,
  recipientState = null,
  recipientGstin = null,
  currency = "INR",
} = {}) {
  const rawPrice = Math.max(0, Number(price || 0));
  const rate =
    gstRate !== null && gstRate !== undefined && String(gstRate).trim() !== "" && Number.isFinite(Number(gstRate))
      ? Math.max(0, Math.min(100, Number(gstRate)))
      : null;

  if (rawPrice <= 0 || rate === null || rate === 0) {
    return {
      currency,
      basePrice: round2(rawPrice),
      gstRate: rate ?? 0,
      gstInclusive: Boolean(gstInclusive),
      gstAmount: 0,
      finalPrice: round2(rawPrice),
      supplyType: "INTRA_STATE",
      placeOfSupply: recipientState || supplierState || null,
      cgstRate: 0,
      cgstAmount: 0,
      sgstRate: 0,
      sgstAmount: 0,
      igstRate: 0,
      igstAmount: 0,
      isTaxApplicable: false,
    };
  }

  const inputPaise = toPaise(rawPrice);
  let basePaise;
  let taxPaise;
  let finalPaise;

  if (gstInclusive) {
    const extracted = extractInclusivePaise(inputPaise, rate, 0);
    basePaise = extracted.taxablePaise;
    taxPaise = extracted.gstPaise;
    finalPaise = inputPaise;
  } else {
    basePaise = inputPaise;
    taxPaise = percentOfPaise(basePaise, rate);
    finalPaise = basePaise + taxPaise;
  }

  const pos = determinePlaceOfSupply({
    transactionType: "DELIVERY",
    itemType: "SERVICES",
    supplierState: supplierState || null,
    supplierGstin: supplierGstin || null,
    billToState: recipientState || null,
    customerState: recipientState || null,
    deliveryState: recipientState || null,
    recipientGstin: recipientGstin || null,
  });

  const isInterState = pos.supplyType === "INTER_STATE";
  let cgstPaise = 0n;
  let sgstPaise = 0n;
  let igstPaise = 0n;

  if (isInterState) {
    igstPaise = taxPaise;
  } else {
    const split = splitCgstSgstPaise(taxPaise);
    cgstPaise = split.cgstPaise;
    sgstPaise = split.sgstPaise;
  }

  return {
    currency,
    basePrice: fromPaise(basePaise),
    gstRate: rate,
    gstInclusive: Boolean(gstInclusive),
    gstAmount: fromPaise(taxPaise),
    finalPrice: fromPaise(finalPaise),
    supplyType: pos.supplyType || "INTRA_STATE",
    placeOfSupply: pos.placeOfSupplyState || recipientState || supplierState || null,
    cgstRate: isInterState ? 0 : round2(rate / 2),
    cgstAmount: fromPaise(cgstPaise),
    sgstRate: isInterState ? 0 : round2(rate / 2),
    sgstAmount: fromPaise(sgstPaise),
    igstRate: isInterState ? rate : 0,
    igstAmount: fromPaise(igstPaise),
    isTaxApplicable: true,
  };
}

/**
 * Infers default category ("TRIAL" vs "PAID") for legacy subscriptionPlans rows
 * that were created before PLAN_CATALOG_META existed.
 */
export function inferPlanCategory(dbPlan, meta = null) {
  const explicit = String(meta?.category || "").trim().toUpperCase();
  if (explicit === "TRIAL" || explicit === "PAID") return explicit;
  const code = String(dbPlan?.code || "").toUpperCase();
  const name = String(dbPlan?.name || "").toUpperCase();
  const price = Number(dbPlan?.price ?? 0);
  if (
    code.includes("TRIAL") ||
    code.includes("TRAIL") ||
    name.includes("TRIAL") ||
    name.includes("TRAIL") ||
    (price === 0 && Number(dbPlan?.annualPrice ?? 0) === 0 && Number(dbPlan?.validityDays ?? 30) <= 30 && code.includes("FREE"))
  ) {
    return "TRIAL";
  }
  return "PAID";
}

/**
 * Infers billing cycle ("TRIAL" | "MONTHLY" | "YEARLY") for a plan.
 */
export function inferBillingCycle(dbPlan, meta = null, category = null) {
  const cat = category || inferPlanCategory(dbPlan, meta);
  if (cat === "TRIAL") return "TRIAL";
  const explicit = String(meta?.billingCycle || "").trim().toUpperCase();
  if (explicit === "ANNUAL") return "YEARLY";
  if (explicit === "MONTHLY" || explicit === "YEARLY") return explicit;
  const days = Number(dbPlan?.validityDays ?? 30);
  if (days >= 300) return "YEARLY";
  return "MONTHLY";
}

/**
 * Normalizes a Cloud Data Connect `subscription_plans` row merged with its
 * optional `PLAN_CATALOG_META` metadata into one authoritative plan object.
 */
export function normalizeUnifiedPlan(dbPlan, meta = null, { defaultGstRate = null, supplierState = null, supplierGstin = null } = {}) {
  const code = String(dbPlan?.code || "").trim().toUpperCase();
  const category = inferPlanCategory(dbPlan, meta);
  const billingCycle = inferBillingCycle(dbPlan, meta, category);
  const features = normalizePlanFeatures(dbPlan?.featuresJson || dbPlan?.features || "[]");
  const isTrial = category === "TRIAL";

  const price = isTrial ? 0 : Math.max(0, Number(dbPlan?.price ?? 0));
  const annualPrice = isTrial ? 0 : Math.max(0, Number(dbPlan?.annualPrice ?? 0));
  const validityDays = Math.max(1, Number(meta?.trialConfig?.durationDays ?? dbPlan?.validityDays ?? (isTrial ? 14 : billingCycle === "YEARLY" ? 365 : 30)));
  const maxBranches = Math.max(1, Number(dbPlan?.maxBranches ?? 1));
  const maxEmployees = Math.max(1, Number(dbPlan?.maxEmployees ?? dbPlan?.maxUsers ?? 2));
  const maxCustomers = Math.max(1, Number(dbPlan?.maxCustomers ?? 500));

  const currency = String(meta?.currency || "INR").trim().toUpperCase();
  const gstRate =
    meta?.gstRate !== undefined && meta?.gstRate !== null && meta?.gstRate !== ""
      ? Number(meta.gstRate)
      : defaultGstRate;
  const gstInclusive = Boolean(meta?.gstInclusive ?? false);

  const gstBreakdown = isTrial
    ? calculatePlanGstBreakdown({ price: 0, gstRate: 0, gstInclusive: false, currency })
    : calculatePlanGstBreakdown({
        price: billingCycle === "YEARLY" ? (annualPrice > 0 ? annualPrice : price) : price,
        gstRate,
        gstInclusive,
        supplierState,
        supplierGstin,
        currency,
      });

  const annualGstBreakdown = isTrial
    ? gstBreakdown
    : calculatePlanGstBreakdown({
        price: annualPrice > 0 ? annualPrice : price * 12,
        gstRate,
        gstInclusive,
        supplierState,
        supplierGstin,
        currency,
      });

  const sortOrder = Number.isFinite(Number(meta?.sortOrder)) ? Number(meta.sortOrder) : price;
  const isActive = dbPlan?.isActive !== false;
  const showOnLanding = meta?.showOnLanding !== undefined ? Boolean(meta.showOnLanding) : isActive;
  const isFeatured = Boolean(meta?.isFeatured ?? false);

  const formatLimit = (v) => (v >= UNLIMITED_LIMIT_VALUE ? "Unlimited" : String(v));

  return {
    id: dbPlan?.id || code,
    code,
    name: dbPlan?.name || code,
    headline: meta?.headline ? String(meta.headline).trim() : dbPlan?.name || code,
    tagline: dbPlan?.tagline || meta?.tagline || "",
    shortDescription: meta?.shortDescription ? String(meta.shortDescription).trim() : dbPlan?.tagline || "",
    detailedDescription: meta?.detailedDescription ? String(meta.detailedDescription).trim() : "",
    category,
    billingCycle,
    isTrial,
    price,
    monthlyPrice: price,
    annualPrice,
    currency,
    validityDays,
    gstRate: isTrial ? 0 : gstRate,
    gstInclusive,
    gstBreakdown,
    annualGstBreakdown,
    sortOrder,
    isFeatured,
    isActive,
    showOnLanding,
    maxBranches,
    maxUsers: maxEmployees,
    maxEmployees,
    maxCustomers,
    featureLimits: {
      maxProducts: Number(meta?.featureLimits?.maxProducts ?? 5000),
      maxMonthlyOrders: Number(meta?.featureLimits?.maxMonthlyOrders ?? 1000),
      maxBusinesses: Number(meta?.featureLimits?.maxBusinesses ?? 1),
      aiUsageLimit: Number(meta?.featureLimits?.aiUsageLimit ?? 100),
      storageMb: Number(meta?.featureLimits?.storageMb ?? 500),
      ...(meta?.featureLimits || {}),
    },
    trialConfig: isTrial
      ? {
          durationDays: validityDays,
          paymentMethodRequired: Boolean(meta?.trialConfig?.paymentMethodRequired ?? false),
          autoConvertToPaid: Boolean(meta?.trialConfig?.autoConvertToPaid ?? false),
          expiryBehavior: String(meta?.trialConfig?.expiryBehavior || "LOCK_PAID_FEATURES").toUpperCase(),
          eligibilityRules: String(meta?.trialConfig?.eligibilityRules || "New businesses only (one trial per business)").trim(),
        }
      : null,
    eligibilityRules: String(meta?.eligibilityRules || "").trim(),
    features,
    featureLabels: features.map(getFeatureDisplayName),
    limits: `${formatLimit(maxBranches)} Branches · ${formatLimit(maxEmployees)} Staff · ${formatLimit(maxCustomers)} Customers`,
    createdAt: dbPlan?.createdAt || null,
    updatedAt: dbPlan?.updatedAt || null,
  };
}

/**
 * Sorts plans deterministically by sortOrder ascending, then price ascending, then name.
 */
export function sortUnifiedPlans(plans = []) {
  return [...plans].sort((a, b) => {
    const so = Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0);
    if (so !== 0) return so;
    const pr = Number(a.price ?? 0) - Number(b.price ?? 0);
    if (pr !== 0) return pr;
    return String(a.name || a.code).localeCompare(String(b.name || b.code));
  });
}

/**
 * Checks whether a plan satisfies `featureKey` from its featuresJson list.
 */
export function planIncludesFeature(planFeatures = [], featureKey) {
  const target = String(featureKey || "").trim().toUpperCase();
  if (!target) return false;
  const normalized = normalizePlanFeatures(planFeatures).map((f) => f.toUpperCase());
  return normalized.includes(target);
}
