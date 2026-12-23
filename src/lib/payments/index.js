import {
  getConfiguredPaymentMode,
  getRazorpayCredentials,
  isLiveModeAuthorized,
  isMockPaymentsEnabled,
  PAYMENT_MODES,
  PAYMENT_PROVIDER_IDS,
} from "./config.js";
import { createMockPaymentProvider } from "./providers/mockProvider.js";
import { createRazorpayPaymentProvider } from "./providers/razorpayProvider.js";

export const PAYMENT_DOMAINS = {
  SAAS_SUBSCRIPTION: "SAAS_SUBSCRIPTION",
  STOREFRONT_ORDER: "STOREFRONT_ORDER",
};

/**
 * Explicit merchant ownership separation:
 * - SaaS subscriptions settle to Vaniga Valagam's platform merchant account.
 * - Individual business storefront customer orders MUST settle to the business's own
 *   merchant account (or an explicitly approved connected-account solution like Razorpay Route).
 */
export function getMerchantOwnershipPolicy(domain) {
  if (domain === PAYMENT_DOMAINS.STOREFRONT_ORDER) {
    return {
      domain,
      merchantAccount: "TENANT_BUSINESS",
      platformAccountAllowed: false,
      supportedOnlineMethods: ["COD", "MOCK_SANDBOX"],
      requiresTenantCredentials: true,
      note: "Storefront customer payments belong to each individual business. Routing customer payments into the Vaniga Valagam platform Razorpay account is prohibited without an approved marketplace/connected-account model.",
    };
  }
  return {
    domain: PAYMENT_DOMAINS.SAAS_SUBSCRIPTION,
    merchantAccount: "PLATFORM",
    platformAccountAllowed: true,
    supportedOnlineMethods: ["FREE_PLAN", "MOCK_SANDBOX", "RAZORPAY_TEST", "RAZORPAY_LIVE"],
    requiresTenantCredentials: false,
    note: "SaaS subscription payments settle directly to the Vaniga Valagam platform merchant account.",
  };
}

/**
 * Returns the active payment provider instance for SaaS subscription payments.
 */
export function resolveSubscriptionPaymentProvider() {
  const mode = getConfiguredPaymentMode();

  if (mode === PAYMENT_MODES.MOCK) {
    if (isMockPaymentsEnabled()) {
      const mock = createMockPaymentProvider();
      return {
        configured: true,
        provider: mock.id,
        mode: mock.mode,
        isTestMode: true,
        isSimulated: true,
        label: mock.label,
        keyId: null,
        instance: mock,
        message: "Development mock payment simulator is active (TEST / SIMULATED).",
      };
    }
    return {
      configured: false,
      provider: null,
      mode: PAYMENT_MODES.MOCK,
      isTestMode: false,
      isSimulated: false,
      label: null,
      keyId: null,
      instance: null,
      message:
        "Mock payment simulator is disabled outside development or when ENABLE_MOCK_PAYMENTS is not true.",
    };
  }

  if (mode === PAYMENT_MODES.RAZORPAY_TEST) {
    const creds = getRazorpayCredentials(PAYMENT_MODES.RAZORPAY_TEST);
    if (!creds.configured) {
      return {
        configured: false,
        provider: null,
        mode: PAYMENT_MODES.RAZORPAY_TEST,
        isTestMode: true,
        isSimulated: false,
        label: "RAZORPAY TEST (NOT CONFIGURED)",
        keyId: null,
        instance: null,
        message:
          "Razorpay Test Mode requires RAZORPAY_TEST_KEY_ID (rzp_test_*) and RAZORPAY_TEST_KEY_SECRET.",
      };
    }
    const rzp = createRazorpayPaymentProvider(PAYMENT_MODES.RAZORPAY_TEST);
    return {
      configured: true,
      provider: rzp.id,
      mode: rzp.mode,
      isTestMode: true,
      isSimulated: false,
      label: rzp.label,
      keyId: rzp.keyId,
      instance: rzp,
      message: "Razorpay Test Mode is active. No real money is charged.",
    };
  }

  if (mode === PAYMENT_MODES.RAZORPAY_LIVE) {
    const creds = getRazorpayCredentials(PAYMENT_MODES.RAZORPAY_LIVE);
    if (!isLiveModeAuthorized()) {
      return {
        configured: false,
        provider: null,
        mode: PAYMENT_MODES.RAZORPAY_LIVE,
        isTestMode: false,
        isSimulated: false,
        label: "RAZORPAY LIVE (BLOCKED)",
        keyId: null,
        instance: null,
        message:
          "Razorpay LIVE mode is blocked without NODE_ENV=production and ALLOW_RAZORPAY_LIVE=true.",
      };
    }
    if (!creds.configured || !creds.webhookConfigured) {
      return {
        configured: false,
        provider: null,
        mode: PAYMENT_MODES.RAZORPAY_LIVE,
        isTestMode: false,
        isSimulated: false,
        label: "RAZORPAY LIVE (INCOMPLETE CONFIG)",
        keyId: null,
        instance: null,
        message:
          "Razorpay LIVE mode requires RAZORPAY_LIVE_KEY_ID (rzp_live_*), RAZORPAY_LIVE_KEY_SECRET, and RAZORPAY_LIVE_WEBHOOK_SECRET.",
      };
    }
    const rzp = createRazorpayPaymentProvider(PAYMENT_MODES.RAZORPAY_LIVE);
    return {
      configured: true,
      provider: rzp.id,
      mode: rzp.mode,
      isTestMode: false,
      isSimulated: false,
      label: rzp.label,
      keyId: rzp.keyId,
      instance: rzp,
      message: "Razorpay LIVE Mode is active.",
    };
  }

  return {
    configured: false,
    provider: null,
    mode: null,
    isTestMode: false,
    isSimulated: false,
    label: null,
    keyId: null,
    instance: null,
    message:
      "Online payment checkout is currently unavailable until a payment gateway is integrated.",
  };
}

export function getPaymentProviderById(providerId, options = {}) {
  const norm = String(providerId || "").trim().toUpperCase();
  if (norm === PAYMENT_PROVIDER_IDS.MOCK_SANDBOX) {
    return createMockPaymentProvider();
  }
  if (norm === PAYMENT_PROVIDER_IDS.RAZORPAY_TEST) {
    return createRazorpayPaymentProvider(PAYMENT_MODES.RAZORPAY_TEST, options);
  }
  if (norm === PAYMENT_PROVIDER_IDS.RAZORPAY_LIVE) {
    return createRazorpayPaymentProvider(PAYMENT_MODES.RAZORPAY_LIVE, options);
  }
  return null;
}

export {
  getConfiguredPaymentMode,
  getRazorpayCredentials,
  getSafePaymentConfigSummary,
  isLiveModeAuthorized,
  isMockPaymentsEnabled,
  PAYMENT_MODES,
  PAYMENT_PROVIDER_IDS,
} from "./config.js";
