export const RETAIL_PAYMENT_METHODS = [
  "CASH",
  "UPI",
  "DEBIT_CARD",
  "CREDIT_CARD",
  "BANK_TRANSFER",
  "SPLIT",
  "PARTIAL",
];

export const LEGACY_COMPAT_METHODS = ["CARD", "CREDIT", "OTHER"];

export const ALL_SALE_PAYMENT_METHODS = [
  "CASH",
  "UPI",
  "DEBIT_CARD",
  "CREDIT_CARD",
  "CARD",
  "BANK_TRANSFER",
  "CREDIT",
  "OTHER",
];

export const PROCESSING_MODES = {
  MANUAL: "MANUAL",
  INTEGRATED: "INTEGRATED",
};

export const MERCHANT_PROVIDERS = {
  NONE: "NONE",
  RAZORPAY: "RAZORPAY",
  PHONEPE: "PHONEPE",
  PAYTM: "PAYTM",
  PINELABS: "PINELABS",
  MOCK_SANDBOX: "MOCK_SANDBOX",
};

export const MERCHANT_ENVIRONMENTS = {
  TEST: "TEST",
  LIVE: "LIVE",
};

export const PAYMENT_INTENT_STATES = {
  PENDING: "PENDING",
  PROCESSING: "PROCESSING",
  SUCCESS: "SUCCESS",
  FAILED: "FAILED",
  CANCELLED: "CANCELLED",
  EXPIRED: "EXPIRED",
  PARTIAL: "PARTIAL",
  REFUNDED: "REFUNDED",
};

export const CONFIRMATION_TYPES = {
  PROVIDER_VERIFIED: "PROVIDER_VERIFIED",
  MANUAL_CONFIRMED: "MANUAL_CONFIRMED",
  SIMULATED_DEV: "SIMULATED_DEV",
};

/**
 * Maps fine-grained retail payment intent states onto the existing
 * SaleOrder.paymentStatus values stored in PostgreSQL.
 */
export function mapIntentStateToSalePaymentStatus(intentState, { paidAmount = 0, totalAmount = 0 } = {}) {
  const st = String(intentState || "").toUpperCase();
  if (st === PAYMENT_INTENT_STATES.REFUNDED) return "REFUNDED";
  if (totalAmount > 0 && paidAmount >= totalAmount - 0.01) return "PAID";
  if (paidAmount > 0) return "PARTIAL";
  if (st === PAYMENT_INTENT_STATES.SUCCESS) return "PAID";
  if (st === PAYMENT_INTENT_STATES.PARTIAL) return "PARTIAL";
  return "UNPAID";
}

/**
 * Provider evaluation metadata based on official Indian retail payment docs.
 * No platform credentials are ever used for retail customer payments.
 */
export const PROVIDER_CATALOG = [
  {
    id: MERCHANT_PROVIDERS.NONE,
    name: "No Gateway (Manual Only)",
    status: "AVAILABLE",
    environmentSupport: ["MANUAL"],
    capabilities: {
      dynamicUpiQr: false,
      staticUpiQr: true,
      cardTerminal: false,
      webhooks: false,
      autoVerification: false,
      providerRefunds: false,
      directSettlement: true,
    },
    credentialFields: [],
    onboardingSummary: "No merchant API onboarding required. Accept Cash, Static UPI QR, Bank Transfer, or standalone EDC card machines and confirm manually.",
    docsUrl: "",
  },
  {
    id: MERCHANT_PROVIDERS.RAZORPAY,
    name: "Razorpay (Business Merchant Account)",
    status: "IMPLEMENTED",
    environmentSupport: ["TEST", "LIVE"],
    capabilities: {
      dynamicUpiQr: true,
      staticUpiQr: true,
      cardTerminal: false,
      webhooks: true,
      autoVerification: true,
      providerRefunds: true,
      directSettlement: true,
    },
    credentialFields: [
      { key: "merchantId", label: "Merchant ID (Optional)", secret: false, placeholder: "MID / Account label" },
      { key: "keyId", label: "API Key ID", secret: false, required: true, placeholder: "rzp_test_... or rzp_live_..." },
      { key: "keySecret", label: "API Key Secret", secret: true, required: true, placeholder: "Enter merchant API Key Secret" },
      { key: "webhookSecret", label: "Webhook Secret", secret: true, required: false, placeholder: "Enter webhook signing secret" },
    ],
    onboardingSummary: "Requires business KYC on Razorpay, QR Codes API activation (for dynamic UPI QR), and configuring your webhook URL in the Razorpay Dashboard.",
    docsUrl: "https://razorpay.com/docs/payments/qr-codes/",
  },
  {
    id: MERCHANT_PROVIDERS.PHONEPE,
    name: "PhonePe Payment Gateway",
    status: "ADAPTER_READY_UNVERIFIED",
    environmentSupport: ["TEST", "LIVE"],
    capabilities: {
      dynamicUpiQr: true,
      staticUpiQr: true,
      cardTerminal: false,
      webhooks: true,
      autoVerification: true,
      providerRefunds: true,
      directSettlement: true,
    },
    credentialFields: [
      { key: "merchantId", label: "Merchant ID", secret: false, required: true, placeholder: "M1234567890" },
      { key: "keyId", label: "Salt Index", secret: false, required: true, placeholder: "1" },
      { key: "keySecret", label: "Salt Key", secret: true, required: true, placeholder: "Enter PhonePe Salt Key" },
      { key: "webhookSecret", label: "Callback Auth / Salt", secret: true, required: false, placeholder: "Optional callback secret" },
    ],
    onboardingSummary: "Requires PhonePe for Business merchant onboarding and API credentials. Dynamic QR/EDC endpoints require merchant-level approval.",
    docsUrl: "https://developer.phonepe.com/v1/docs/about-phonepe-pg",
  },
  {
    id: MERCHANT_PROVIDERS.PAYTM,
    name: "Paytm for Business",
    status: "ADAPTER_READY_UNVERIFIED",
    environmentSupport: ["TEST", "LIVE"],
    capabilities: {
      dynamicUpiQr: true,
      staticUpiQr: true,
      cardTerminal: true,
      webhooks: true,
      autoVerification: true,
      providerRefunds: true,
      directSettlement: true,
    },
    credentialFields: [
      { key: "merchantId", label: "Merchant ID (MID)", secret: false, required: true, placeholder: "Paytm MID" },
      { key: "keySecret", label: "Merchant Key", secret: true, required: true, placeholder: "Enter Paytm Merchant Key" },
      { key: "keyId", label: "Website / POS ID", secret: false, required: false, placeholder: "DEFAULT or WEBSTAGING" },
      { key: "webhookSecret", label: "Webhook Secret", secret: true, required: false, placeholder: "Optional webhook secret" },
    ],
    onboardingSummary: "Requires Paytm for Business KYC and Dynamic QR / All-in-One POS activation. EDC terminal push requires Paytm-issued POS device ID.",
    docsUrl: "https://business.paytm.com/docs/",
  },
  {
    id: MERCHANT_PROVIDERS.PINELABS,
    name: "Pine Labs (Plutus Cloud Terminal)",
    status: "HARDWARE_REQUIRED_UNVERIFIED",
    environmentSupport: ["TEST", "LIVE"],
    capabilities: {
      dynamicUpiQr: true,
      staticUpiQr: true,
      cardTerminal: true,
      webhooks: true,
      autoVerification: true,
      providerRefunds: true,
      directSettlement: true,
    },
    credentialFields: [
      { key: "merchantId", label: "Merchant ID", secret: false, required: true, placeholder: "Pine Labs Merchant ID" },
      { key: "keyId", label: "Security Token / Store POS ID", secret: false, required: true, placeholder: "Store / Client ID" },
      { key: "keySecret", label: "Security Token / API Secret", secret: true, required: true, placeholder: "Enter Plutus Cloud API secret" },
      { key: "webhookSecret", label: "Webhook Secret", secret: true, required: false, placeholder: "Optional webhook secret" },
    ],
    onboardingSummary: "Requires Pine Labs merchant agreement, Plutus Smart / Android POS hardware mapped to billing counters, and Cloud Integration API access.",
    docsUrl: "https://developer.pinelabs.com/",
  },
  {
    id: MERCHANT_PROVIDERS.MOCK_SANDBOX,
    name: "Mock Sandbox (Development Only)",
    status: "DEV_ONLY",
    environmentSupport: ["TEST"],
    capabilities: {
      dynamicUpiQr: true,
      staticUpiQr: true,
      cardTerminal: true,
      webhooks: false,
      autoVerification: true,
      providerRefunds: true,
      directSettlement: false,
    },
    credentialFields: [],
    onboardingSummary: "Local development/testing simulator only. Automatically disabled in production. Transactions are clearly labeled TEST / SIMULATED.",
    docsUrl: "",
  },
];

export function getProviderMeta(providerId) {
  const norm = String(providerId || "NONE").toUpperCase();
  return PROVIDER_CATALOG.find((p) => p.id === norm) || PROVIDER_CATALOG[0];
}

export function getDefaultEnabledMethods() {
  return {
    CASH: true,
    UPI: true,
    DEBIT_CARD: true,
    CREDIT_CARD: true,
    BANK_TRANSFER: true,
    SPLIT: true,
    PARTIAL: true,
  };
}
