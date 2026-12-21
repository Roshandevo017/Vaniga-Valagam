export const MESSAGING_CHANNELS = ["WHATSAPP", "SMS"];

export const MESSAGING_FEATURE_KEYS = {
  WHATSAPP: "WHATSAPP_NOTIFICATIONS",
  SMS: "SMS_NOTIFICATIONS",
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
    defaultChannels: { WHATSAPP: true, SMS: true },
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
    defaultChannels: { WHATSAPP: true, SMS: true },
    defaultEnabled: true,
    defaultTemplateName: "vv_payment_confirmation",
    defaultBody:
      "Hi {{customerName}}, we received your payment of {{amount}} via {{paymentMethod}} for {{orderNumber}} at {{businessName}}.",
    variables: ["customerName", "amount", "paymentMethod", "orderNumber", "businessName"],
    requiresMarketingConsent: false,
  },
  {
    key: "INVOICE_PDF",
    label: "Invoice PDF Sharing",
    audience: "CUSTOMER",
    category: "UTILITY",
    description: "Share tax invoice PDF link or document over WhatsApp/SMS.",
    defaultChannels: { WHATSAPP: true, SMS: false },
    defaultEnabled: true,
    defaultTemplateName: "vv_invoice_pdf",
    defaultBody:
      "Hi {{customerName}}, your invoice {{invoiceNumber}} ({{amount}}) from {{businessName}} is ready: {{invoiceUrl}}",
    variables: ["customerName", "invoiceNumber", "amount", "businessName", "invoiceUrl"],
    requiresMarketingConsent: false,
  },
  {
    key: "RESERVATION_CONFIRMATION",
    label: "Reservation Confirmation",
    audience: "CUSTOMER",
    category: "UTILITY",
    description: "Sent when inventory/order stock is reserved for a customer.",
    defaultChannels: { WHATSAPP: true, SMS: true },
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
    defaultChannels: { WHATSAPP: true, SMS: true },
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
    defaultChannels: { WHATSAPP: true, SMS: false },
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
    defaultChannels: { WHATSAPP: true, SMS: true },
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
    defaultChannels: { WHATSAPP: true, SMS: false },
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
    defaultChannels: { WHATSAPP: true, SMS: true },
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
    defaultChannels: { WHATSAPP: true, SMS: false },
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
    defaultChannels: { WHATSAPP: true, SMS: false },
    defaultEnabled: true,
    defaultTemplateName: "vv_employee_branch_alert",
    defaultBody:
      "{{businessName}} ({{branchName}}): {{title}} — {{message}}",
    variables: ["businessName", "branchName", "title", "message"],
    requiresMarketingConsent: false,
  },
];

export const EVENT_MAP = new Map(MESSAGING_EVENTS.map((e) => [e.key, e]));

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
    smsOptIn: parsed.smsOptIn !== false,
    marketingOptIn: Boolean(parsed.marketingOptIn),
    optedOutAt: parsed.optedOutAt || null,
    optOutReason: parsed.optOutReason || null,
    updatedAt: parsed.updatedAt || null,
  };
}

export function evaluateCustomerConsent(rawJson, channel, { isPromotional = false } = {}) {
  const consent = parseCustomerConsent(rawJson);
  if (consent.optedOutAt) {
    return { allowed: false, reason: "CUSTOMER_OPTED_OUT", consent };
  }
  if (channel === "WHATSAPP" && !consent.whatsappOptIn) {
    return { allowed: false, reason: "WHATSAPP_OPTED_OUT", consent };
  }
  if (channel === "SMS" && !consent.smsOptIn) {
    return { allowed: false, reason: "SMS_OPTED_OUT", consent };
  }
  if (isPromotional && !consent.marketingOptIn) {
    return { allowed: false, reason: "MARKETING_CONSENT_REQUIRED", consent };
  }
  return { allowed: true, reason: null, consent };
}

export function getDefaultEventSettings() {
  const events = {};
  for (const ev of MESSAGING_EVENTS) {
    events[ev.key] = {
      isEnabled: ev.defaultEnabled,
      channels: {
        WHATSAPP: Boolean(ev.defaultChannels.WHATSAPP),
        SMS: Boolean(ev.defaultChannels.SMS),
      },
    };
  }
  return events;
}
