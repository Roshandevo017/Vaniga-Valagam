import { decryptSecret, encryptSecret, maskSecret } from "../messaging/crypto.js";

export const PAYMENT_MODES = {
  MOCK: "MOCK",
  RAZORPAY_TEST: "RAZORPAY_TEST",
  RAZORPAY_LIVE: "RAZORPAY_LIVE",
};

export const PAYMENT_PROVIDER_IDS = {
  MOCK_SANDBOX: "MOCK_SANDBOX",
  RAZORPAY_TEST: "RAZORPAY_TEST",
  RAZORPAY_LIVE: "RAZORPAY_LIVE",
};

const VALID_MODES = new Set(Object.values(PAYMENT_MODES));

function cleanEnv(name) {
  const raw = process.env[name];
  if (raw === undefined || raw === null) return "";
  return String(raw).trim();
}

function isTrue(val) {
  return String(val || "").trim().toLowerCase() === "true";
}

export function isDevelopmentEnv() {
  return cleanEnv("NODE_ENV") === "development";
}

export function isProductionEnv() {
  return cleanEnv("NODE_ENV") === "production";
}

/**
 * Explicit production authorization gate for LIVE payments.
 */
export function isLiveModeAuthorized() {
  return isProductionEnv() && isTrue(cleanEnv("ALLOW_RAZORPAY_LIVE"));
}

/**
 * Reads separate Test and Live Razorpay credentials from server environment variables.
 * Never mixes test and live credentials.
 */
export function getRazorpayCredentials(targetMode = PAYMENT_MODES.RAZORPAY_TEST) {
  if (targetMode === PAYMENT_MODES.RAZORPAY_LIVE) {
    const keyId = cleanEnv("RAZORPAY_LIVE_KEY_ID");
    const keySecret = cleanEnv("RAZORPAY_LIVE_KEY_SECRET");
    const webhookSecret = cleanEnv("RAZORPAY_LIVE_WEBHOOK_SECRET");
    const validKeyPrefix = keyId.startsWith("rzp_live_");
    return {
      mode: PAYMENT_MODES.RAZORPAY_LIVE,
      keyId: validKeyPrefix ? keyId : "",
      keySecret,
      webhookSecret,
      keyPrefixValid: !keyId || validKeyPrefix,
      configured: Boolean(validKeyPrefix && keySecret),
      webhookConfigured: Boolean(webhookSecret),
      authorized: isLiveModeAuthorized(),
    };
  }

  // Test mode: prefers dedicated RAZORPAY_TEST_* variables.
  // Allows legacy RAZORPAY_KEY_ID only if it is explicitly a test key (rzp_test_*).
  const legacyKeyId = cleanEnv("RAZORPAY_KEY_ID");
  const isLegacyTest = legacyKeyId.startsWith("rzp_test_");

  const keyId = cleanEnv("RAZORPAY_TEST_KEY_ID") || (isLegacyTest ? legacyKeyId : "");
  const keySecret =
    cleanEnv("RAZORPAY_TEST_KEY_SECRET") || (isLegacyTest ? cleanEnv("RAZORPAY_KEY_SECRET") : "");
  const webhookSecret =
    cleanEnv("RAZORPAY_TEST_WEBHOOK_SECRET") ||
    (isLegacyTest ? cleanEnv("RAZORPAY_WEBHOOK_SECRET") : "");
  const validKeyPrefix = keyId.startsWith("rzp_test_");

  return {
    mode: PAYMENT_MODES.RAZORPAY_TEST,
    keyId: validKeyPrefix ? keyId : "",
    keySecret,
    webhookSecret,
    keyPrefixValid: !keyId || validKeyPrefix,
    configured: Boolean(validKeyPrefix && keySecret),
    webhookConfigured: Boolean(webhookSecret),
    authorized: true,
  };
}

/**
 * Resolves the configured platform payment mode.
 * Never activates RAZORPAY_LIVE without explicit production authorization and live keys.
 * Never enables MOCK outside development or when RAZORPAY_LIVE is selected.
 */
export function getConfiguredPaymentMode() {
  const explicit = cleanEnv("PAYMENT_MODE").toUpperCase();

  if (VALID_MODES.has(explicit)) {
    return explicit;
  }

  // Backwards-compatible fallback when PAYMENT_MODE is not explicitly set:
  if (isDevelopmentEnv() && isTrue(cleanEnv("ENABLE_MOCK_PAYMENTS"))) {
    return PAYMENT_MODES.MOCK;
  }

  const testCreds = getRazorpayCredentials(PAYMENT_MODES.RAZORPAY_TEST);
  if (testCreds.configured) {
    return PAYMENT_MODES.RAZORPAY_TEST;
  }

  return null;
}

export function isMockPaymentsEnabled() {
  const mode = getConfiguredPaymentMode();
  if (mode === PAYMENT_MODES.RAZORPAY_LIVE) return false;
  if (!isDevelopmentEnv()) return false;
  if (mode === PAYMENT_MODES.MOCK) {
    return isTrue(cleanEnv("ENABLE_MOCK_PAYMENTS")) || cleanEnv("PAYMENT_MODE").toUpperCase() === PAYMENT_MODES.MOCK;
  }
  return false;
}

/**
 * Returns a non-secret status summary safe for API responses and Super Admin UI.
 */
export function getSafePaymentConfigSummary() {
  const mode = getConfiguredPaymentMode();
  const testCreds = getRazorpayCredentials(PAYMENT_MODES.RAZORPAY_TEST);
  const liveCreds = getRazorpayCredentials(PAYMENT_MODES.RAZORPAY_LIVE);
  const mockEnabled = isMockPaymentsEnabled();
  const liveAllowed =
    isLiveModeAuthorized() && liveCreds.configured && liveCreds.webhookConfigured;

  return {
    mode: mode || "UNCONFIGURED",
    nodeEnv: cleanEnv("NODE_ENV") || "unknown",
    mockEnabled,
    razorpayTest: {
      configured: testCreds.configured,
      webhookConfigured: testCreds.webhookConfigured,
      keyPrefixValid: testCreds.keyPrefixValid,
      keyIdMasked: testCreds.keyId ? maskSecret(testCreds.keyId) : null,
      requiredEnvKeys: [
        "RAZORPAY_TEST_KEY_ID",
        "RAZORPAY_TEST_KEY_SECRET",
        "RAZORPAY_TEST_WEBHOOK_SECRET",
      ],
    },
    razorpayLive: {
      configured: liveCreds.configured,
      webhookConfigured: liveCreds.webhookConfigured,
      keyPrefixValid: liveCreds.keyPrefixValid,
      authorized: liveCreds.authorized,
      readyForLive: liveAllowed,
      keyIdMasked: liveCreds.keyId ? maskSecret(liveCreds.keyId) : null,
      requiredEnvKeys: [
        "ALLOW_RAZORPAY_LIVE",
        "RAZORPAY_LIVE_KEY_ID",
        "RAZORPAY_LIVE_KEY_SECRET",
        "RAZORPAY_LIVE_WEBHOOK_SECRET",
      ],
    },
  };
}

export { encryptSecret, decryptSecret, maskSecret };
