import crypto from "node:crypto";
import { timingSafeCompare } from "../../messaging/crypto.js";
import {
  getRazorpayCredentials,
  PAYMENT_MODES,
  PAYMENT_PROVIDER_IDS,
} from "../config.js";

const RAZORPAY_API_BASE = "https://api.razorpay.com/v1";

function buildBasicAuthHeader(keyId, keySecret) {
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`, "utf8").toString("base64")}`;
}

export function computeRazorpayCheckoutSignature(orderId, paymentId, keySecret) {
  return crypto
    .createHmac("sha256", String(keySecret))
    .update(`${String(orderId)}|${String(paymentId)}`)
    .digest("hex");
}

export function computeRazorpayWebhookSignature(rawBody, webhookSecret) {
  return crypto
    .createHmac("sha256", String(webhookSecret))
    .update(String(rawBody))
    .digest("hex");
}

export function verifyRazorpayCheckoutSignatureRaw({
  orderId,
  paymentId,
  signature,
  keySecret,
}) {
  if (!orderId || !paymentId || !signature || !keySecret) return false;
  const expected = computeRazorpayCheckoutSignature(orderId, paymentId, keySecret);
  return timingSafeCompare(expected, String(signature).trim());
}

export function verifyRazorpayWebhookSignatureRaw({
  rawBody,
  signature,
  webhookSecret,
}) {
  if (!rawBody || !signature || !webhookSecret) return false;
  const expected = computeRazorpayWebhookSignature(rawBody, webhookSecret);
  return timingSafeCompare(expected, String(signature).trim());
}

export function createRazorpayPaymentProvider(
  mode = PAYMENT_MODES.RAZORPAY_TEST,
  { fetchImpl = globalThis.fetch, credentialsOverride = null } = {}
) {
  const isLive = mode === PAYMENT_MODES.RAZORPAY_LIVE;
  const providerId = isLive
    ? PAYMENT_PROVIDER_IDS.RAZORPAY_LIVE
    : PAYMENT_PROVIDER_IDS.RAZORPAY_TEST;
  const creds = credentialsOverride || getRazorpayCredentials(mode);

  return {
    id: providerId,
    mode,
    isSimulated: false,
    isTestMode: !isLive,
    label: isLive ? "RAZORPAY LIVE" : "RAZORPAY TEST",
    configured: Boolean(creds.configured),
    webhookConfigured: Boolean(creds.webhookConfigured),
    authorized: Boolean(creds.authorized),
    keyId: creds.keyId || null,

    async createOrder({ amountInInr, currency = "INR", receipt, notes = {} }) {
      if (isLive && !creds.authorized) {
        return {
          ok: false,
          status: 403,
          code: "LIVE_MODE_NOT_AUTHORIZED",
          message:
            "Razorpay LIVE mode is blocked until explicit production authorization (ALLOW_RAZORPAY_LIVE=true) is configured.",
        };
      }
      if (!creds.configured) {
        return {
          ok: false,
          status: 503,
          code: "PAYMENT_PROVIDER_NOT_CONFIGURED",
          message: `Razorpay ${isLive ? "LIVE" : "TEST"} credentials are not configured on the server.`,
        };
      }
      if (isLive && !creds.webhookConfigured) {
        return {
          ok: false,
          status: 503,
          code: "WEBHOOK_SECRET_REQUIRED",
          message: "Razorpay LIVE mode requires a configured webhook secret.",
        };
      }

      const amountPaise = Math.round(Number(amountInInr || 0) * 100);
      if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
        return {
          ok: false,
          status: 422,
          code: "INVALID_AMOUNT",
          message: "Order amount must be greater than zero.",
        };
      }

      const safeCurrency = String(currency || "INR").trim().toUpperCase();
      const safeReceipt = String(receipt || `vv_${Date.now()}`).slice(0, 40);

      let response;
      try {
        response = await fetchImpl(`${RAZORPAY_API_BASE}/orders`, {
          method: "POST",
          headers: {
            Authorization: buildBasicAuthHeader(creds.keyId, creds.keySecret),
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            amount: amountPaise,
            currency: safeCurrency,
            receipt: safeReceipt,
            notes,
          }),
        });
      } catch (err) {
        console.error(`[Razorpay:${mode}] Order creation network error:`, err?.message || "unknown");
        return {
          ok: false,
          status: 502,
          code: "GATEWAY_UNAVAILABLE",
          message: "Unable to reach Razorpay order API. Please retry.",
        };
      }

      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.id) {
        const errMsg =
          data?.error?.description ||
          data?.error?.reason ||
          `Razorpay order creation failed (${response.status}).`;
        console.error(`[Razorpay:${mode}] Order API error ${response.status}:`, errMsg);
        return {
          ok: false,
          status: response.status >= 400 && response.status < 500 ? 422 : 502,
          code: "GATEWAY_ORDER_FAILED",
          message: "Payment gateway rejected order creation. Please retry or contact support.",
        };
      }

      return {
        ok: true,
        provider: providerId,
        mode,
        isSimulated: false,
        isTestMode: !isLive,
        orderId: data.id,
        amount: Number((Number(data.amount || amountPaise) / 100).toFixed(2)),
        amountPaise: Number(data.amount || amountPaise),
        currency: String(data.currency || safeCurrency).toUpperCase(),
        keyId: creds.keyId,
        receipt: data.receipt || safeReceipt,
        status: data.status || "created",
      };
    },

    verifyPaymentSignature({ orderId, paymentId, signature }) {
      return verifyRazorpayCheckoutSignatureRaw({
        orderId,
        paymentId,
        signature,
        keySecret: creds.keySecret,
      });
    },

    async fetchPaymentStatus(paymentId) {
      if (!creds.configured) {
        return {
          ok: false,
          status: 503,
          code: "PAYMENT_PROVIDER_NOT_CONFIGURED",
          message: "Razorpay credentials are not configured.",
        };
      }
      if (!paymentId || typeof paymentId !== "string") {
        return {
          ok: false,
          status: 422,
          code: "VALIDATION_ERROR",
          message: "Valid Razorpay payment ID is required.",
        };
      }

      let response;
      try {
        response = await fetchImpl(
          `${RAZORPAY_API_BASE}/payments/${encodeURIComponent(paymentId.trim())}`,
          {
            method: "GET",
            headers: {
              Authorization: buildBasicAuthHeader(creds.keyId, creds.keySecret),
            },
          }
        );
      } catch (err) {
        console.error(`[Razorpay:${mode}] Payment fetch error:`, err?.message || "unknown");
        return {
          ok: false,
          status: 502,
          code: "GATEWAY_UNAVAILABLE",
          message: "Unable to verify payment status with Razorpay.",
        };
      }

      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.id) {
        return {
          ok: false,
          status: response.status === 404 ? 404 : 502,
          code: "PAYMENT_FETCH_FAILED",
          message: "Could not retrieve payment verification details from Razorpay.",
        };
      }

      // Only persist non-sensitive settlement metadata. Never return/store card numbers, CVV, OTP.
      return {
        ok: true,
        paymentId: data.id,
        orderId: data.order_id || null,
        status: String(data.status || "").toLowerCase(),
        amountPaise: Number(data.amount || 0),
        currency: String(data.currency || "INR").toUpperCase(),
        method: data.method ? String(data.method).toUpperCase() : null,
        captured: Boolean(data.captured),
        errorCode: data.error_code || null,
        errorDescription: data.error_description || null,
        createdAt: data.created_at || null,
      };
    },

    verifyWebhookSignature({ rawBody, signature }) {
      return verifyRazorpayWebhookSignatureRaw({
        rawBody,
        signature,
        webhookSecret: creds.webhookSecret,
      });
    },
  };
}
