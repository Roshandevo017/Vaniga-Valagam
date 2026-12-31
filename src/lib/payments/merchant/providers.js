import crypto from "node:crypto";
import { timingSafeCompare } from "../../messaging/crypto.js";
import {
  getProviderMeta,
  MERCHANT_ENVIRONMENTS,
  MERCHANT_PROVIDERS,
  PAYMENT_INTENT_STATES,
} from "./constants.js";

const RAZORPAY_API_BASE = "https://api.razorpay.com/v1";

function isDevMockAllowed() {
  return (
    process.env.NODE_ENV === "development" ||
    String(process.env.ENABLE_MOCK_PAYMENTS || "").trim().toLowerCase() === "true"
  );
}

function buildBasicAuth(keyId, keySecret) {
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`, "utf8").toString("base64")}`;
}

function computeHmacHex(payload, secret) {
  return crypto.createHmac("sha256", String(secret)).update(String(payload)).digest("hex");
}

function buildUpiDeepLink({ upiId, payeeName, amount, txnRef, note }) {
  const pa = encodeURIComponent(String(upiId || "").trim());
  const pn = encodeURIComponent(String(payeeName || "Merchant").trim().slice(0, 60));
  const am = Number(amount || 0).toFixed(2);
  const tr = encodeURIComponent(String(txnRef || "").slice(0, 35));
  const tn = encodeURIComponent(String(note || "POS Bill Payment").slice(0, 50));
  return `upi://pay?pa=${pa}&pn=${pn}&am=${am}&cu=INR&tr=${tr}&tn=${tn}`;
}

function createRazorpayMerchantAdapter({ credentials, environment, fetchImpl = globalThis.fetch }) {
  const keyId = String(credentials?.keyId || "").trim();
  const keySecret = String(credentials?.keySecret || "").trim();
  const webhookSecret = String(credentials?.webhookSecret || "").trim();
  const isLive = environment === MERCHANT_ENVIRONMENTS.LIVE;
  const keyPrefixValid = isLive ? keyId.startsWith("rzp_live_") : keyId.startsWith("rzp_test_");

  return {
    provider: MERCHANT_PROVIDERS.RAZORPAY,
    environment,
    isSimulated: false,
    capabilities: getProviderMeta(MERCHANT_PROVIDERS.RAZORPAY).capabilities,
    configured: Boolean(keyId && keySecret && keyPrefixValid),

    async testConnection() {
      if (!keyId || !keySecret) {
        return { ok: false, status: "MISSING_CREDENTIALS", message: "Razorpay Key ID and Key Secret are required." };
      }
      if (!keyPrefixValid) {
        return {
          ok: false,
          status: "KEY_ENV_MISMATCH",
          message: isLive
            ? "LIVE environment requires a key starting with rzp_live_."
            : "TEST environment requires a key starting with rzp_test_.",
        };
      }
      try {
        const res = await fetchImpl(`${RAZORPAY_API_BASE}/orders?count=1`, {
          method: "GET",
          headers: { Authorization: buildBasicAuth(keyId, keySecret) },
        });
        if (res.ok) {
          return {
            ok: true,
            status: "VERIFIED",
            message: `Connected to Razorpay merchant account (${environment}).`,
            capabilities: getProviderMeta(MERCHANT_PROVIDERS.RAZORPAY).capabilities,
          };
        }
        return {
          ok: false,
          status: "AUTH_FAILED",
          message: `Razorpay rejected merchant credentials (HTTP ${res.status}).`,
        };
      } catch (err) {
        return {
          ok: false,
          status: "NETWORK_ERROR",
          message: err?.message || "Unable to reach Razorpay API.",
        };
      }
    },

    async createDynamicUpiQr({ amount, currency = "INR", txnRef, expiresInSeconds = 300, notes = {} }) {
      if (!this.configured) {
        return {
          ok: false,
          code: "MERCHANT_NOT_CONFIGURED",
          message: "Business Razorpay merchant credentials are missing or do not match the selected environment.",
        };
      }
      const amountPaise = Math.round(Number(amount || 0) * 100);
      if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
        return { ok: false, code: "INVALID_AMOUNT", message: "Amount must be greater than zero." };
      }
      const closeBy = Math.floor(Date.now() / 1000) + Math.max(120, Number(expiresInSeconds || 300));
      try {
        const res = await fetchImpl(`${RAZORPAY_API_BASE}/payments/qr_codes`, {
          method: "POST",
          headers: {
            Authorization: buildBasicAuth(keyId, keySecret),
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            type: "upi_qr",
            name: String(notes.businessName || "Vaniga Valagam POS").slice(0, 60),
            usage: "single_use",
            fixed_amount: true,
            payment_amount: amountPaise,
            description: `Bill Ref ${txnRef}`.slice(0, 120),
            close_by: closeBy,
            notes: {
              ...notes,
              txnRef,
              currency,
            },
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.id) {
          return {
            ok: false,
            code: "PROVIDER_QR_ERROR",
            message: data?.error?.description || `Razorpay QR API failed (HTTP ${res.status}).`,
          };
        }
        return {
          ok: true,
          providerRef: data.id,
          qrImageUrl: data.image_url || null,
          qrPayload: data.image_content || data.image_url || null,
          expiresAt: new Date(closeBy * 1000).toISOString(),
          isSimulated: false,
        };
      } catch (err) {
        return {
          ok: false,
          code: "PROVIDER_NETWORK_ERROR",
          message: err?.message || "Unable to reach Razorpay QR API.",
        };
      }
    },

    async verifyDynamicQrStatus(providerRef) {
      if (!this.configured) {
        return { ok: false, code: "MERCHANT_NOT_CONFIGURED", message: "Razorpay merchant credentials not configured." };
      }
      try {
        const res = await fetchImpl(
          `${RAZORPAY_API_BASE}/payments/qr_codes/${encodeURIComponent(providerRef)}/payments`,
          {
            method: "GET",
            headers: { Authorization: buildBasicAuth(keyId, keySecret) },
          }
        );
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          return { ok: false, code: "PROVIDER_VERIFY_ERROR", message: `Razorpay status check failed (HTTP ${res.status}).` };
        }
        const items = Array.isArray(data?.items) ? data.items : [];
        const captured = items.find((p) => String(p.status || "").toLowerCase() === "captured");
        if (captured) {
          return {
            ok: true,
            state: PAYMENT_INTENT_STATES.SUCCESS,
            providerPaymentId: captured.id,
            amount: Number((Number(captured.amount || 0) / 100).toFixed(2)),
            currency: String(captured.currency || "INR").toUpperCase(),
            method: String(captured.method || "UPI").toUpperCase(),
          };
        }
        const failed = items.find((p) => String(p.status || "").toLowerCase() === "failed");
        if (failed) {
          return {
            ok: true,
            state: PAYMENT_INTENT_STATES.FAILED,
            providerPaymentId: failed.id,
            failureReason: failed.error_description || failed.error_code || "Payment failed at provider.",
          };
        }
        return { ok: true, state: PAYMENT_INTENT_STATES.PENDING };
      } catch (err) {
        return { ok: false, code: "PROVIDER_NETWORK_ERROR", message: err?.message || "Unable to verify Razorpay QR status." };
      }
    },

    async initiateCardTerminal() {
      return {
        ok: false,
        code: "TERMINAL_NOT_SUPPORTED",
        message: "Razorpay standard QR/PG adapter does not support physical EDC card terminal push. Use Pine Labs/Paytm EDC or manual card terminal fallback.",
      };
    },

    async initiateRefund({ providerPaymentId, amount, notes = {} }) {
      if (!this.configured) {
        return { ok: false, code: "MERCHANT_NOT_CONFIGURED", message: "Razorpay merchant credentials not configured." };
      }
      if (!providerPaymentId) {
        return { ok: false, code: "MISSING_PAYMENT_REF", message: "Provider payment ID is required for gateway refunds." };
      }
      const amountPaise = Math.round(Number(amount || 0) * 100);
      try {
        const res = await fetchImpl(
          `${RAZORPAY_API_BASE}/payments/${encodeURIComponent(providerPaymentId)}/refund`,
          {
            method: "POST",
            headers: {
              Authorization: buildBasicAuth(keyId, keySecret),
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ amount: amountPaise, notes }),
          }
        );
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.id) {
          return {
            ok: false,
            code: "PROVIDER_REFUND_ERROR",
            message: data?.error?.description || `Razorpay refund failed (HTTP ${res.status}).`,
          };
        }
        return {
          ok: true,
          refundRef: data.id,
          status: String(data.status || "processed").toUpperCase(),
        };
      } catch (err) {
        return { ok: false, code: "PROVIDER_NETWORK_ERROR", message: err?.message || "Unable to reach Razorpay refund API." };
      }
    },

    verifyWebhookSignature({ rawBody, signature }) {
      if (!webhookSecret || !rawBody || !signature) return false;
      const expected = computeHmacHex(rawBody, webhookSecret);
      return timingSafeCompare(expected, String(signature).trim());
    },
  };
}

function createUnverifiedPartnerAdapter({ provider, credentials, environment }) {
  const meta = getProviderMeta(provider);
  const hasMerchantId = Boolean(String(credentials?.merchantId || "").trim());
  const hasSecret = Boolean(String(credentials?.keySecret || "").trim());
  const webhookSecret = String(credentials?.webhookSecret || credentials?.keySecret || "").trim();

  return {
    provider,
    environment,
    isSimulated: false,
    capabilities: meta.capabilities,
    configured: Boolean(hasMerchantId && hasSecret),

    async testConnection() {
      if (!hasMerchantId || !hasSecret) {
        return {
          ok: false,
          status: "MISSING_CREDENTIALS",
          message: `${meta.name} requires merchant credentials before connection verification.`,
        };
      }
      return {
        ok: false,
        status: "UNVERIFIED_EXTERNAL_API",
        message: `${meta.name} credentials saved securely, but live API handshake requires provider-issued onboarding keys and endpoint activation. Manual payment mode remains fully available.`,
        capabilities: meta.capabilities,
      };
    },

    async createDynamicUpiQr() {
      return {
        ok: false,
        code: "PROVIDER_UNVERIFIED",
        message: `${meta.name} dynamic UPI QR integration is not verified in this environment without live merchant API access. Use Static UPI QR or Razorpay (with merchant credentials).`,
      };
    },

    async verifyDynamicQrStatus() {
      return {
        ok: false,
        code: "PROVIDER_UNVERIFIED",
        message: `${meta.name} status verification requires live merchant API credentials.`,
      };
    },

    async initiateCardTerminal({ terminalId }) {
      return {
        ok: false,
        code: "HARDWARE_UNVERIFIED",
        message: `${meta.name} physical card terminal push (${terminalId || "unmapped"}) requires certified EDC hardware and active merchant Cloud POS credentials. Use manual standalone card terminal fallback.`,
      };
    },

    async initiateRefund() {
      return {
        ok: false,
        code: "PROVIDER_UNVERIFIED",
        message: `${meta.name} automated refund requires verified live merchant credentials. Record refund manually instead.`,
      };
    },

    verifyWebhookSignature({ rawBody, signature }) {
      if (!webhookSecret || !rawBody || !signature) return false;
      const expected = computeHmacHex(rawBody, webhookSecret);
      return timingSafeCompare(expected, String(signature).trim());
    },
  };
}

function createMockSandboxAdapter({ environment }) {
  return {
    provider: MERCHANT_PROVIDERS.MOCK_SANDBOX,
    environment: MERCHANT_ENVIRONMENTS.TEST,
    isSimulated: true,
    capabilities: getProviderMeta(MERCHANT_PROVIDERS.MOCK_SANDBOX).capabilities,
    configured: isDevMockAllowed(),

    async testConnection() {
      if (!isDevMockAllowed()) {
        return {
          ok: false,
          status: "DISABLED_IN_PRODUCTION",
          message: "Mock Sandbox provider is strictly disabled in production.",
        };
      }
      return {
        ok: true,
        status: "SANDBOX_SIMULATED",
        message: "Mock Sandbox ready for local testing (TEST / SIMULATED — no real money).",
        capabilities: getProviderMeta(MERCHANT_PROVIDERS.MOCK_SANDBOX).capabilities,
      };
    },

    async createDynamicUpiQr({ amount, txnRef, expiresInSeconds = 300, businessName = "Demo Store" }) {
      if (!isDevMockAllowed()) {
        return { ok: false, code: "DISABLED_IN_PRODUCTION", message: "Mock Sandbox is disabled in production." };
      }
      const qrPayload = buildUpiDeepLink({
        upiId: "sandbox.merchant@upi",
        payeeName: businessName,
        amount,
        txnRef,
        note: `SANDBOX ${txnRef}`,
      });
      return {
        ok: true,
        providerRef: `MOCK-QR-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
        qrImageUrl: null,
        qrPayload,
        expiresAt: new Date(Date.now() + Math.max(60, Number(expiresInSeconds || 300)) * 1000).toISOString(),
        isSimulated: true,
      };
    },

    async verifyDynamicQrStatus() {
      return { ok: true, state: PAYMENT_INTENT_STATES.PENDING, isSimulated: true };
    },

    async initiateCardTerminal({ terminalId, amount, txnRef }) {
      if (!isDevMockAllowed()) {
        return { ok: false, code: "DISABLED_IN_PRODUCTION", message: "Mock Sandbox is disabled in production." };
      }
      return {
        ok: true,
        providerRef: `MOCK-EDC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
        terminalId: terminalId || "TERM-SIM-01",
        amount,
        txnRef,
        status: PAYMENT_INTENT_STATES.PROCESSING,
        isSimulated: true,
      };
    },

    async initiateRefund({ amount }) {
      if (!isDevMockAllowed()) {
        return { ok: false, code: "DISABLED_IN_PRODUCTION", message: "Mock Sandbox is disabled in production." };
      }
      return {
        ok: true,
        refundRef: `MOCK-RFND-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
        amount,
        status: "PROCESSED",
        isSimulated: true,
      };
    },

    verifyWebhookSignature() {
      return false;
    },
  };
}

export function createMerchantPaymentAdapter({
  provider = MERCHANT_PROVIDERS.NONE,
  environment = MERCHANT_ENVIRONMENTS.TEST,
  credentials = {},
  fetchImpl = globalThis.fetch,
} = {}) {
  const norm = String(provider || "NONE").trim().toUpperCase();
  const env = String(environment || "TEST").trim().toUpperCase() === "LIVE"
    ? MERCHANT_ENVIRONMENTS.LIVE
    : MERCHANT_ENVIRONMENTS.TEST;

  if (norm === MERCHANT_PROVIDERS.RAZORPAY) {
    return createRazorpayMerchantAdapter({ credentials, environment: env, fetchImpl });
  }
  if (
    norm === MERCHANT_PROVIDERS.PHONEPE ||
    norm === MERCHANT_PROVIDERS.PAYTM ||
    norm === MERCHANT_PROVIDERS.PINELABS
  ) {
    return createUnverifiedPartnerAdapter({ provider: norm, credentials, environment: env });
  }
  if (norm === MERCHANT_PROVIDERS.MOCK_SANDBOX) {
    return createMockSandboxAdapter({ environment: env });
  }
  return {
    provider: MERCHANT_PROVIDERS.NONE,
    environment: env,
    isSimulated: false,
    configured: false,
    capabilities: getProviderMeta(MERCHANT_PROVIDERS.NONE).capabilities,
    async testConnection() {
      return { ok: true, status: "MANUAL_ONLY", message: "Manual payment mode active. No gateway required." };
    },
    async createDynamicUpiQr() {
      return { ok: false, code: "NO_GATEWAY", message: "No integrated payment provider configured. Use Static UPI QR or manual confirmation." };
    },
    async verifyDynamicQrStatus() {
      return { ok: false, code: "NO_GATEWAY", message: "No integrated payment provider configured." };
    },
    async initiateCardTerminal() {
      return { ok: false, code: "NO_GATEWAY", message: "No integrated card terminal provider configured. Use manual card terminal fallback." };
    },
    async initiateRefund() {
      return { ok: false, code: "NO_GATEWAY", message: "No integrated refund provider configured. Record refund manually." };
    },
    verifyWebhookSignature() {
      return false;
    },
  };
}

export { buildUpiDeepLink, isDevMockAllowed };
