import crypto from "node:crypto";
import { PAYMENT_MODES, PAYMENT_PROVIDER_IDS } from "../config.js";

export function createMockPaymentProvider() {
  return {
    id: PAYMENT_PROVIDER_IDS.MOCK_SANDBOX,
    mode: PAYMENT_MODES.MOCK,
    isSimulated: true,
    isTestMode: true,
    label: "TEST / SIMULATED",

    async createOrder({ amountInInr, currency = "INR", receipt = null, notes = {} }) {
      const orderId = `mock_ord_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
      return {
        ok: true,
        provider: PAYMENT_PROVIDER_IDS.MOCK_SANDBOX,
        mode: PAYMENT_MODES.MOCK,
        isSimulated: true,
        isTestMode: true,
        orderId,
        amount: Number(amountInInr || 0),
        amountPaise: Math.round(Number(amountInInr || 0) * 100),
        currency: String(currency || "INR").toUpperCase(),
        keyId: null,
        receipt,
        notes,
      };
    },

    verifyPaymentSignature({ orderId, expectedOrderId }) {
      if (orderId && expectedOrderId && String(orderId) !== String(expectedOrderId)) {
        return false;
      }
      return true;
    },

    async fetchPaymentStatus({ paymentId, expectedOrderId, amountPaise, currency = "INR", outcome = "SUCCESS" }) {
      const norm = String(outcome || "SUCCESS").trim().toUpperCase();
      const mappedPaymentId =
        paymentId || `mock_pay_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;

      if (norm === "FAILED") {
        return {
          ok: true,
          status: "failed",
          paymentId: mappedPaymentId,
          orderId: expectedOrderId,
          amountPaise,
          currency,
          isSimulated: true,
        };
      }
      if (norm === "CANCELLED") {
        return {
          ok: true,
          status: "cancelled",
          paymentId: mappedPaymentId,
          orderId: expectedOrderId,
          amountPaise,
          currency,
          isSimulated: true,
        };
      }
      return {
        ok: true,
        status: "captured",
        paymentId: mappedPaymentId,
        orderId: expectedOrderId,
        amountPaise,
        currency,
        isSimulated: true,
      };
    },

    verifyWebhookSignature() {
      return false;
    },
  };
}
