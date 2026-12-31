import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  buildUpiDeepLink,
  createMerchantPaymentAdapter,
} from "./providers.js";
import {
  mapIntentStateToSalePaymentStatus,
  MERCHANT_ENVIRONMENTS,
  MERCHANT_PROVIDERS,
  PAYMENT_INTENT_STATES,
  PROVIDER_CATALOG,
} from "./constants.js";
import { encryptSecret, decryptSecret, maskSecret } from "../../messaging/crypto.js";

test("constants expose all required Indian retail payment providers", () => {
  const ids = PROVIDER_CATALOG.map((p) => p.id);
  assert.ok(ids.includes("NONE"));
  assert.ok(ids.includes("RAZORPAY"));
  assert.ok(ids.includes("PHONEPE"));
  assert.ok(ids.includes("PAYTM"));
  assert.ok(ids.includes("PINELABS"));
  assert.ok(ids.includes("MOCK_SANDBOX"));
});

test("payment intent states map cleanly to existing SaleOrder.paymentStatus values", () => {
  assert.equal(mapIntentStateToSalePaymentStatus(PAYMENT_INTENT_STATES.SUCCESS, { paidAmount: 1000, totalAmount: 1000 }), "PAID");
  assert.equal(mapIntentStateToSalePaymentStatus(PAYMENT_INTENT_STATES.PARTIAL, { paidAmount: 500, totalAmount: 1500 }), "PARTIAL");
  assert.equal(mapIntentStateToSalePaymentStatus(PAYMENT_INTENT_STATES.PENDING, { paidAmount: 0, totalAmount: 1500 }), "UNPAID");
  assert.equal(mapIntentStateToSalePaymentStatus(PAYMENT_INTENT_STATES.FAILED, { paidAmount: 0, totalAmount: 1500 }), "UNPAID");
  assert.equal(mapIntentStateToSalePaymentStatus(PAYMENT_INTENT_STATES.REFUNDED, { paidAmount: 1500, totalAmount: 1500 }), "REFUNDED");
});

test("merchant secrets are encrypted with AES-256-GCM and masked safely", () => {
  const raw = "super_secret_merchant_key_12345";
  const enc = encryptSecret(raw);
  assert.ok(enc.startsWith("enc:v1:"));
  assert.notEqual(enc, raw);
  assert.equal(decryptSecret(enc), raw);
  const masked = maskSecret(raw);
  assert.ok(!masked.includes("secret_merchant"));
  assert.ok(masked.includes("••••••"));
});

test("manual mode adapter works without any gateway credentials", async () => {
  const adapter = createMerchantPaymentAdapter({ provider: MERCHANT_PROVIDERS.NONE });
  const conn = await adapter.testConnection();
  assert.equal(conn.ok, true);
  assert.equal(conn.status, "MANUAL_ONLY");

  const qr = await adapter.createDynamicUpiQr({ amount: 250, txnRef: "VV-TEST-1" });
  assert.equal(qr.ok, false);
  assert.equal(qr.code, "NO_GATEWAY");
});

test("Razorpay merchant adapter validates env prefix and verifies webhook signatures", async () => {
  const badEnvAdapter = createMerchantPaymentAdapter({
    provider: MERCHANT_PROVIDERS.RAZORPAY,
    environment: MERCHANT_ENVIRONMENTS.LIVE,
    credentials: { keyId: "rzp_test_12345", keySecret: "sec" },
  });
  const mismatch = await badEnvAdapter.testConnection();
  assert.equal(mismatch.ok, false);
  assert.equal(mismatch.status, "KEY_ENV_MISMATCH");

  const webhookSecret = "whsec_business_test_999";
  const mockFetch = async (url, init) => {
    if (String(url).includes("/orders?count=1")) {
      return { ok: true, status: 200, json: async () => ({ items: [] }) };
    }
    if (String(url).endsWith("/payments/qr_codes")) {
      const body = JSON.parse(init.body);
      assert.equal(body.payment_amount, 150000);
      assert.equal(body.fixed_amount, true);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          id: "qr_test_abc123",
          image_url: "https://rzp.io/i/qr_test",
        }),
      };
    }
    if (String(url).includes("/payments/qr_codes/qr_test_abc123/payments")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          items: [{ id: "pay_test_789", status: "captured", amount: 150000, currency: "INR", method: "upi" }],
        }),
      };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };

  const rzp = createMerchantPaymentAdapter({
    provider: MERCHANT_PROVIDERS.RAZORPAY,
    environment: MERCHANT_ENVIRONMENTS.TEST,
    credentials: { keyId: "rzp_test_biz123", keySecret: "biz_secret", webhookSecret },
    fetchImpl: mockFetch,
  });

  const conn = await rzp.testConnection();
  assert.equal(conn.ok, true);
  assert.equal(conn.status, "VERIFIED");

  const qr = await rzp.createDynamicUpiQr({ amount: 1500, txnRef: "VV-261230-ABCD" });
  assert.equal(qr.ok, true);
  assert.equal(qr.providerRef, "qr_test_abc123");
  assert.equal(qr.isSimulated, false);

  const verified = await rzp.verifyDynamicQrStatus("qr_test_abc123");
  assert.equal(verified.ok, true);
  assert.equal(verified.state, "SUCCESS");
  assert.equal(verified.providerPaymentId, "pay_test_789");

  const rawBody = JSON.stringify({ event: "qr_code.credited", payload: { payment: { entity: { amount: 150000 } } } });
  const goodSig = crypto.createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  assert.equal(rzp.verifyWebhookSignature({ rawBody, signature: goodSig }), true);
  assert.equal(rzp.verifyWebhookSignature({ rawBody, signature: "tampered_sig" }), false);
});

test("PhonePe, Paytm, and Pine Labs adapters honestly report unverified without live API/hardware", async () => {
  for (const prov of [MERCHANT_PROVIDERS.PHONEPE, MERCHANT_PROVIDERS.PAYTM, MERCHANT_PROVIDERS.PINELABS]) {
    const adapter = createMerchantPaymentAdapter({
      provider: prov,
      credentials: { merchantId: "M123", keySecret: "S123" },
    });
    const conn = await adapter.testConnection();
    assert.equal(conn.ok, false);
    assert.equal(conn.status, "UNVERIFIED_EXTERNAL_API");
    const qr = await adapter.createDynamicUpiQr({ amount: 500, txnRef: "VV-1" });
    assert.equal(qr.ok, false);
    assert.equal(qr.code, "PROVIDER_UNVERIFIED");
  }
});

test("UPI deep link builder generates valid amount-specific link", () => {
  const link = buildUpiDeepLink({
    upiId: "store@upi",
    payeeName: "Vaniga Grocery",
    amount: 700,
    txnRef: "VV-261230-1234",
    note: "POS Bill",
  });
  assert.ok(link.startsWith("upi://pay?"));
  assert.ok(link.includes("pa=store%40upi"));
  assert.ok(link.includes("am=700.00"));
  assert.ok(link.includes("cu=INR"));
  assert.ok(link.includes("tr=VV-261230-1234"));
});

test("mock sandbox adapter is strictly blocked in production", async () => {
  const prevEnv = process.env.NODE_ENV;
  const prevFlag = process.env.ENABLE_MOCK_PAYMENTS;
  process.env.NODE_ENV = "production";
  delete process.env.ENABLE_MOCK_PAYMENTS;
  try {
    const adapter = createMerchantPaymentAdapter({ provider: MERCHANT_PROVIDERS.MOCK_SANDBOX });
    const conn = await adapter.testConnection();
    assert.equal(conn.ok, false);
    assert.equal(conn.status, "DISABLED_IN_PRODUCTION");
    const qr = await adapter.createDynamicUpiQr({ amount: 100, txnRef: "VV-PROD-TEST" });
    assert.equal(qr.ok, false);
    assert.equal(qr.code, "DISABLED_IN_PRODUCTION");
  } finally {
    process.env.NODE_ENV = prevEnv;
    if (prevFlag !== undefined) process.env.ENABLE_MOCK_PAYMENTS = prevFlag;
  }
});
