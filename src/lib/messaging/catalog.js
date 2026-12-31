export const MESSAGING_CHANNELS = ["WHATSAPP"];

export const MESSAGING_FEATURE_KEYS = {
  WHATSAPP: "WHATSAPP_NOTIFICATIONS",
  AUTOMATION: "MESSAGING_AUTOMATION",
};

export const DELIVERY_STATUSES = [
  "QUEUED",
  "SENT",
  "DELIVERED",
  "READ",
  "FAILED",
  "RETRYING",
  "OPTED_OUT",
  "SKIPPED_DISABLED",
  "CONFIG_REQUIRED",
  "PLAN_RESTRICTED",
  "TEMPLATE_NOT_APPROVED",
  "WINDOW_EXPIRED",
];

export const TEMPLATE_APPROVAL_STATUSES = [
  "NOT_SUBMITTED",
  "PENDING",
  "APPROVED",
  "REJECTED",
  "PAUSED",
];

export const MESSAGING_EVENTS = [
  {
    key: "ORDER_CONFIRMATION",
    label: "Order Confirmation",
    audience: "CUSTOMER",
    category: "UTILITY",
    description: "Sent when a POS or online order is confirmed.",
    defaultChannels: { WHATSAPP: true },
    defaultEnabled: true,
    defaultTemplateName: "vv_order_confirmation",
    defaultBody:
      "Hi {{customerName}}, your order {{orderNumber}} for {{amount}} at {{businessName}} is confirmed. Thank you for shopping with us!",
    variables: ["customerName", "orderNumber", "amount", "businessName", "branchName"],
    requiresMarketingConsent: false,
  },
  {
    key: "PAYMENT_CONFIRMATION",
    label: "Payment Confirmation",
    audience: "CUSTOMER",
    category: "UTILITY",
    description: "Sent when a payment is received and verified.",
    defaultChannels: { WHATSAPP: true },
    defaultEnabled: true,
    defaultTemplateName: "vv_payment_confirmation",
    defaultBody:
      "Hi {{customerName}}, we received your payment of {{amount}} via {{paymentMethod}} for {{orderNumber}} at {{businessName}}.",
    variables: ["customerName", "amount", "paymentMethod", "orderNumber", "businessName"],
    requiresMarketingConsent: false,
  },
  {
    key: "PAYMENT_FAILED",
    label: "Payment Failure Notification",
    audience: "CUSTOMER",
    category: "UTILITY",
    description: "Sent when a payment attempt fails.",
    defaultChannels: { WHATSAPP: true },
    defaultEnabled: true,
    defaultTemplateName: "vv_payment_failed",
    defaultBody:
      "Hi {{customerName}}, your payment of {{amount}} for {{orderNumber}} at {{businessName}} could not be completed. Reason: {{reason}}.",
    variables: ["customerName", "amount", "orderNumber", "businessName", "reason"],
    requiresMarketingConsent: false,
  },
  {
    key: "INVOICE_PDF",
    label: "Invoice PDF Sharing",
    audience: "CUSTOMER",
    category: "UTILITY",
    description: "Share tax invoice PDF link or document over WhatsApp.",
    defaultChannels: { WHATSAPP: true },
    defaultEnabled: true,
    defaultTemplateName: "vv_invoice_pdf",
    defaultBody:
      "Hi {{customerName}}, your invoice {{invoiceNumber}} ({{amount}}) from {{businessName}} is ready: {{invoiceUrl}}",
    variables: ["customerName", "invoiceNumber", "amount", "businessName", "invoiceUrl"],
    requiresMarketingConsent: false,
  },
  {
    key: "PICKUP_OTP",
    label: "Pickup OTP",
    audience: "CUSTOMER",
    category: "AUTHENTICATION",
    description: "One-time pickup verification code delivered via an approved WhatsApp Authentication template.",
    defaultChannels: { WHATSAPP: true },
    defaultEnabled: true,
    defaultTemplateName: "vv_pickup_otp",
    defaultBody:
      "Your pickup verification code for {{orderNumber}} at {{businessName}} is {{otp}}. Do not share this code with anyone.",
    variables: ["otp", "orderNumber", "businessName"],
    requiresMarketingConsent: false,
  },
  {
    key: "RESERVATION_CONFIRMATION",
    label: "Reservation Confirmation",
    audience: "CUSTOMER",
    category: "UTILITY",
    description: "Sent when inventory/order stock is reserved for a customer.",
    defaultChannels: { WHATSAPP: true },
    defaultEnabled: true,
    defaultTemplateName: "vv_reservation_confirmation",
    defaultBody:
      "Hi {{customerName}}, your reservation for {{orderNumber}} ({{itemSummary}}) at {{businessName}} is confirmed until {{expiresAt}}.",
    variables: ["customerName", "orderNumber", "itemSummary", "businessName", "expiresAt"],
    requiresMarketingConsent: false,
  },
  {
    key: "RESERVATION_EXPIRY_REMINDER",
    label: "Reservation Expiry Reminder",
    audience: "CUSTOMER",
    category: "UTILITY",
    description: "Reminds customers before a stock reservation expires.",
    defaultChannels: { WHATSAPP: true },
    defaultEnabled: true,
    defaultTemplateName: "vv_reservation_expiry",
    defaultBody:
      "Reminder: Hi {{customerName}}, your reservation {{orderNumber}} at {{businessName}} expires on {{expiresAt}}. Please complete checkout to keep your items.",
    variables: ["customerName", "orderNumber", "businessName", "expiresAt"],
    requiresMarketingConsent: false,
  },
  {
    key: "LOYALTY_REWARD",
    label: "Loyalty Reward Notification",
    audience: "CUSTOMER",
    category: "UTILITY",
    description: "Sent when loyalty points are earned, redeemed, or adjusted.",
    defaultChannels: { WHATSAPP: true },
    defaultEnabled: true,
    defaultTemplateName: "vv_loyalty_reward",
    defaultBody:
      "Hi {{customerName}}, {{pointsText}} at {{businessName}}! Your updated loyalty balance is {{balanceAfter}} points.",
    variables: ["customerName", "pointsText", "balanceAfter", "businessName"],
    requiresMarketingConsent: false,
  },
  {
    key: "CREDIT_PAYMENT_REMINDER",
    label: "Credit / Khata Payment Reminder",
    audience: "CUSTOMER",
    category: "UTILITY",
    description: "Sent to customers with pending credit/Khata balance due.",
    defaultChannels: { WHATSAPP: true },
    defaultEnabled: true,
    defaultTemplateName: "vv_credit_reminder",
    defaultBody:
      "Hi {{customerName}}, a friendly reminder that {{dueAmount}} is pending for your account at {{businessName}} (due: {{dueDate}}). {{note}}",
    variables: ["customerName", "dueAmount", "businessName", "dueDate", "note"],
    requiresMarketingConsent: false,
  },
  {
    key: "PROMOTIONAL",
    label: "Promotional Notifications",
    audience: "CUSTOMER",
    category: "MARKETING",
    description: "Offers & campaigns. Strictly requires explicit customer opt-in consent.",
    defaultChannels: { WHATSAPP: true },
    defaultEnabled: false,
    defaultTemplateName: "vv_promotional_offer",
    defaultBody:
      "Hi {{customerName}}, special offer from {{businessName}}: {{offerText}}. Reply STOP to opt out.",
    variables: ["customerName", "businessName", "offerText", "offerCode"],
    requiresMarketingConsent: true,
  },
  {
    key: "LOW_STOCK_ALERT",
    label: "Low-Stock Alerts",
    audience: "INTERNAL",
    category: "UTILITY",
    description: "Alerts business/branch managers when stock drops to reorder level.",
    defaultChannels: { WHATSAPP: true },
    defaultEnabled: true,
    defaultTemplateName: "vv_low_stock_alert",
    defaultBody:
      "Low Stock Alert ({{businessName}} - {{branchName}}): {{productName}} is at {{availableQuantity}} units (reorder level: {{reorderLevel}}).",
    variables: ["businessName", "branchName", "productName", "availableQuantity", "reorderLevel"],
    requiresMarketingConsent: false,
  },
  {
    key: "DAILY_SALES_SUMMARY",
    label: "Daily Sales Summary",
    audience: "INTERNAL",
    category: "UTILITY",
    description: "Daily totals of orders, revenue, tax, and top payment mode.",
    defaultChannels: { WHATSAPP: true },
    defaultEnabled: true,
    defaultTemplateName: "vv_daily_sales_summary",
    defaultBody:
      "Daily Sales Summary ({{dateKey}}) - {{businessName}}: {{totalOrders}} orders | Revenue: {{totalRevenue}} | Paid: {{totalPaid}} | Pending: {{pendingAmount}}.",
    variables: ["dateKey", "businessName", "totalOrders", "totalRevenue", "totalPaid", "pendingAmount"],
    requiresMarketingConsent: false,
  },
  {
    key: "EMPLOYEE_BRANCH_ALERT",
    label: "Employee & Branch Notifications",
    audience: "INTERNAL",
    category: "UTILITY",
    description: "Staff onboarding, branch updates, and operational alerts.",
    defaultChannels: { WHATSAPP: true },
    defaultEnabled: true,
    defaultTemplateName: "vv_employee_branch_alert",
    defaultBody:
      "{{businessName}} ({{branchName}}): {{title}} — {{message}}",
    variables: ["businessName", "branchName", "title", "message"],
    requiresMarketingConsent: false,
  },
];

export const EVENT_MAP = new Map(MESSAGING_EVENTS.map((e) => [e.key, e]));

export const OPT_OUT_KEYWORDS = new Set([
  "STOP",
  "UNSUBSCRIBE",
  "CANCEL",
  "END",
  "QUIT",
  "OPT OUT",
  "OPTOUT",
]);

export const OPT_IN_KEYWORDS = new Set([
  "START",
  "SUBSCRIBE",
  "UNSTOP",
  "OPT IN",
  "OPTIN",
]);

export function classifyInboundConsentKeyword(rawText) {
  const normalized = String(rawText || "")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();
  if (!normalized) return null;
  if (OPT_OUT_KEYWORDS.has(normalized)) return { action: "OPT_OUT", keyword: normalized };
  if (OPT_IN_KEYWORDS.has(normalized)) return { action: "OPT_IN", keyword: normalized };
  return null;
}

export function renderTemplateString(template, variables = {}) {
  return String(template || "").replace(/\{\{(\w+)\}\}/g, (_match, key) => {
    const val = variables[key];
    return val !== undefined && val !== null ? String(val) : "";
  });
}

export function buildOrderedTemplateParams(variableNames = [], variables = {}) {
  return (variableNames || []).map((name) => ({
    type: "text",
    text: String(variables[name] ?? "").slice(0, 1024),
  }));
}

export function parseCustomerConsent(rawJson) {
  let parsed = {};
  if (rawJson && typeof rawJson === "string") {
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      parsed = {};
    }
  } else if (rawJson && typeof rawJson === "object") {
    parsed = rawJson;
  }
  return {
    whatsappOptIn: parsed.whatsappOptIn !== false,
    marketingOptIn: Boolean(parsed.marketingOptIn),
    marketingOptedOutAt: parsed.marketingOptedOutAt || null,
    optedOutAt: parsed.optedOutAt || null,
    optOutReason: parsed.optOutReason || null,
    lastInboundMessageAt: parsed.lastInboundMessageAt || null,
    updatedAt: parsed.updatedAt || null,
  };
}

/**
 * Evaluates WhatsApp consent separately for promotional vs transactional messages.
 * STOP / UNSUBSCRIBE sets marketingOptIn=false and marketingOptedOutAt, blocking
 * promotional messages while keeping transactional/legally required notifications allowed
 * unless whatsappOptIn is explicitly false or optedOutAt is set for full opt-out.
 */
export function evaluateCustomerConsent(rawJson, channel = "WHATSAPP", { isPromotional = false } = {}) {
  const consent = parseCustomerConsent(rawJson);
  if (String(channel || "WHATSAPP").toUpperCase() !== "WHATSAPP") {
    return { allowed: false, reason: "UNSUPPORTED_CHANNEL", consent };
  }
  if (isPromotional) {
    if (consent.marketingOptedOutAt || consent.optedOutAt) {
      return { allowed: false, reason: "MARKETING_OPTED_OUT", consent };
    }
    if (!consent.marketingOptIn) {
      return { allowed: false, reason: "MARKETING_CONSENT_REQUIRED", consent };
    }
    if (!consent.whatsappOptIn) {
      return { allowed: false, reason: "WHATSAPP_OPTED_OUT", consent };
    }
    return { allowed: true, reason: null, consent };
  }
  // Transactional / utility / authentication messages are separated from promotional opt-out.
  if (!consent.whatsappOptIn) {
    return { allowed: false, reason: "WHATSAPP_OPTED_OUT", consent };
  }
  return { allowed: true, reason: null, consent };
}

export function isWithinWhatsAppServiceWindow(lastInboundMessageAt, nowMs = Date.now()) {
  if (!lastInboundMessageAt) return false;
  const ts = typeof lastInboundMessageAt === "number"
    ? lastInboundMessageAt
    : Date.parse(String(lastInboundMessageAt));
  if (!Number.isFinite(ts) || ts <= 0) return false;
  return nowMs - ts >= 0 && nowMs - ts <= 24 * 60 * 60 * 1000;
}

export function getDefaultEventSettings() {
  const events = {};
  for (const ev of MESSAGING_EVENTS) {
    events[ev.key] = {
      isEnabled: ev.defaultEnabled,
      channels: {
        WHATSAPP: Boolean(ev.defaultChannels.WHATSAPP),
      },
    };
  }
  return events;
}
