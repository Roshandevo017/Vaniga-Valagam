import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  getConfiguredPaymentMode,
  getRazorpayCredentials,
  isLiveModeAuthorized,
  isMockPaymentsEnabled,
  PAYMENT_MODES,
  PAYMENT_PROVIDER_IDS,
  encryptSecret,
  decryptSecret,
  maskSecret,
} from "./config.js";
import { createMockPaymentProvider } from "./providers/mockProvider.js";
import {
  computeRazorpayCheckoutSignature,
  computeRazorpayWebhookSignature,
  createRazorpayPaymentProvider,
  verifyRazorpayCheckoutSignatureRaw,
  verifyRazorpayWebhookSignatureRaw,
} from "./providers/razorpayProvider.js";

function withEnv(vars, fn) {
  const backup = {};
  for (const [k, v] of Object.entries(vars)) {
    backup[k] = process.env[k];
    if (v === undefined || v === null) delete process.env[k];
    else process.env[k] = String(v);
  }
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      for (const [k, v] of Object.entries(backup)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    });
}

test("1. Mock payment success creates order and verifies simulated capture", async () => {
  const mock = createMockPaymentProvider();
  assert.equal(mock.id, PAYMENT_PROVIDER_IDS.MOCK_SANDBOX);
  assert.equal(mock.isSimulated, true);

  const order = await mock.createOrder({
    amountInInr: 999,
    currency: "INR",
    receipt: "sub_test_1",
  });
  assert.equal(order.ok, true);
  assert.ok(order.orderId.startsWith("mock_ord_"));
  assert.equal(order.amountPaise, 99900);
  assert.equal(order.isSimulated, true);

  assert.equal(
    mock.verifyPaymentSignature({ orderId: order.orderId, expectedOrderId: order.orderId }),
    true
  );

  const status = await mock.fetchPaymentStatus({
    expectedOrderId: order.orderId,
    amountPaise: order.amountPaise,
    outcome: "SUCCESS",
  });
  assert.equal(status.status, "captured");
  assert.equal(status.isSimulated, true);
  assert.ok(status.paymentId.startsWith("mock_pay_"));
});

test("2. Mock payment failure returns failed status without capture", async () => {
  const mock = createMockPaymentProvider();
  const status = await mock.fetchPaymentStatus({
    expectedOrderId: "mock_ord_fail123",
    amountPaise: 99900,
    outcome: "FAILED",
  });
  assert.equal(status.ok, true);
  assert.equal(status.status, "failed");
  assert.equal(status.isSimulated, true);
});

test("3. Razorpay test payment order creation, signature check, and server fetch verification", async () => {
  const testSecret = "rzp_test_secret_unit_001";
  const fakeFetch = async (url, opts) => {
    if (url.endsWith("/orders") && opts?.method === "POST") {
      const body = JSON.parse(opts.body);
      assert.equal(body.amount, 149900);
      assert.equal(body.currency, "INR");
      return {
        ok: true,
        status: 200,
        json: async () => ({
          id: "order_TestABC123",
          amount: 149900,
          currency: "INR",
          receipt: body.receipt,
          status: "created",
        }),
      };
    }
    if (url.includes("/payments/pay_TestXYZ789")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          id: "pay_TestXYZ789",
          order_id: "order_TestABC123",
          status: "captured",
          amount: 149900,
          currency: "INR",
          method: "upi",
          captured: true,
        }),
      };
    }
    throw new Error(`Unexpected fetch URL: ${url}`);
  };

  const provider = createRazorpayPaymentProvider(PAYMENT_MODES.RAZORPAY_TEST, {
    fetchImpl: fakeFetch,
    credentialsOverride: {
      mode: PAYMENT_MODES.RAZORPAY_TEST,
      keyId: "rzp_test_1234567890",
      keySecret: testSecret,
      webhookSecret: "whsec_test_001",
      configured: true,
      webhookConfigured: true,
      authorized: true,
    },
  });

  const order = await provider.createOrder({
    amountInInr: 1499,
    currency: "INR",
    receipt: "sub_rzp_test",
  });
  assert.equal(order.ok, true);
  assert.equal(order.provider, PAYMENT_PROVIDER_IDS.RAZORPAY_TEST);
  assert.equal(order.orderId, "order_TestABC123");
  assert.equal(order.isTestMode, true);
  assert.equal(order.isSimulated, false);

  const validSig = computeRazorpayCheckoutSignature(
    "order_TestABC123",
    "pay_TestXYZ789",
    testSecret
  );
  assert.equal(
    provider.verifyPaymentSignature({
      orderId: "order_TestABC123",
      paymentId: "pay_TestXYZ789",
      signature: validSig,
    }),
    true
  );

  const remote = await provider.fetchPaymentStatus("pay_TestXYZ789");
  assert.equal(remote.ok, true);
  assert.equal(remote.status, "captured");
  assert.equal(remote.orderId, "order_TestABC123");
  assert.equal(remote.amountPaise, 149900);
  assert.equal(remote.card, undefined);
});

test("4. Razorpay test payment failure status is accurately surfaced", async () => {
  const provider = createRazorpayPaymentProvider(PAYMENT_MODES.RAZORPAY_TEST, {
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        id: "pay_Fail001",
        order_id: "order_TestFail",
        status: "failed",
        amount: 99900,
        currency: "INR",
        error_code: "BAD_REQUEST_ERROR",
        error_description: "Payment failed by bank",
      }),
    }),
    credentialsOverride: {
      mode: PAYMENT_MODES.RAZORPAY_TEST,
      keyId: "rzp_test_1234567890",
      keySecret: "rzp_test_secret_unit_001",
      webhookSecret: "whsec_test_001",
      configured: true,
      webhookConfigured: true,
      authorized: true,
    },
  });

  const remote = await provider.fetchPaymentStatus("pay_Fail001");
  assert.equal(remote.ok, true);
  assert.equal(remote.status, "failed");
  assert.equal(remote.errorCode, "BAD_REQUEST_ERROR");
});

test("5. Invalid checkout and webhook signatures are strictly rejected", () => {
  const secret = "rzp_test_secret_sig_check";
  const whSecret = "whsec_sig_check";

  const okCheckout = verifyRazorpayCheckoutSignatureRaw({
    orderId: "order_1",
    paymentId: "pay_1",
    signature: computeRazorpayCheckoutSignature("order_1", "pay_1", secret),
    keySecret: secret,
  });
  assert.equal(okCheckout, true);

  const badCheckout = verifyRazorpayCheckoutSignatureRaw({
    orderId: "order_1",
    paymentId: "pay_1",
    signature: "deadbeef".repeat(8),
    keySecret: secret,
  });
  assert.equal(badCheckout, false);

  const tamperedOrder = verifyRazorpayCheckoutSignatureRaw({
    orderId: "order_TAMPERED",
    paymentId: "pay_1",
    signature: computeRazorpayCheckoutSignature("order_1", "pay_1", secret),
    keySecret: secret,
  });
  assert.equal(tamperedOrder, false);

  const rawBody = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_1" } } } });
  const validWhSig = computeRazorpayWebhookSignature(rawBody, whSecret);
  assert.equal(
    verifyRazorpayWebhookSignatureRaw({ rawBody, signature: validWhSig, webhookSecret: whSecret }),
    true
  );
  assert.equal(
    verifyRazorpayWebhookSignatureRaw({ rawBody: rawBody + " ", signature: validWhSig, webhookSecret: whSecret }),
    false
  );
});

test("6. Mock webhook signature is always rejected", () => {
  const mock = createMockPaymentProvider();
  assert.equal(mock.verifyWebhookSignature({ rawBody: "{}", signature: "abc" }), false);
});

test("7. Mock payment cancellation returns cancelled status", async () => {
  const mock = createMockPaymentProvider();
  const status = await mock.fetchPaymentStatus({
    expectedOrderId: "mock_ord_cancel",
    amountPaise: 49900,
    outcome: "CANCELLED",
  });
  assert.equal(status.status, "cancelled");
});

test("8. LIVE mode is strictly blocked without production env and explicit authorization", async () => {
  await withEnv(
    {
      NODE_ENV: "development",
      PAYMENT_MODE: "RAZORPAY_LIVE",
      ALLOW_RAZORPAY_LIVE: "false",
      ENABLE_MOCK_PAYMENTS: "true",
      RAZORPAY_LIVE_KEY_ID: "rzp_live_blocked",
      RAZORPAY_LIVE_KEY_SECRET: "secret_live",
      RAZORPAY_LIVE_WEBHOOK_SECRET: "whsec_live",
    },
    async () => {
      assert.equal(isLiveModeAuthorized(), false);
      assert.equal(isMockPaymentsEnabled(), false);

      const liveProvider = createRazorpayPaymentProvider(PAYMENT_MODES.RAZORPAY_LIVE);
      const res = await liveProvider.createOrder({ amountInInr: 500 });
      assert.equal(res.ok, false);
      assert.equal(res.code, "LIVE_MODE_NOT_AUTHORIZED");
    }
  );
});

test("9. Credential separation: test mode ignores live keys and live mode ignores test keys", async () => {
  await withEnv(
    {
      NODE_ENV: "development",
      RAZORPAY_TEST_KEY_ID: "",
      RAZORPAY_KEY_ID: "rzp_live_wrong_prefix",
      RAZORPAY_KEY_SECRET: "should_not_use",
      RAZORPAY_LIVE_KEY_ID: "rzp_test_wrong_prefix",
      RAZORPAY_LIVE_KEY_SECRET: "should_not_use",
    },
    () => {
      const testCreds = getRazorpayCredentials(PAYMENT_MODES.RAZORPAY_TEST);
      assert.equal(testCreds.configured, false);
      assert.equal(testCreds.keyId, "");

      const liveCreds = getRazorpayCredentials(PAYMENT_MODES.RAZORPAY_LIVE);
      assert.equal(liveCreds.configured, false);
      assert.equal(liveCreds.keyId, "");
    }
  );
});

test("10. Payment mode disables mock outside development", async () => {
  await withEnv(
    {
      NODE_ENV: "production",
      PAYMENT_MODE: "MOCK",
      ENABLE_MOCK_PAYMENTS: "true",
    },
    () => {
      assert.equal(getConfiguredPaymentMode(), PAYMENT_MODES.MOCK);
      assert.equal(isMockPaymentsEnabled(), false);
    }
  );
});

test("11. Secret encryption/decryption and masking reuse AES-256-GCM safely", async () => {
  await withEnv({ MESSAGING_ENCRYPTION_KEY: "test-encryption-key-material-32bytes" }, () => {
    const plain = `rzp_test_${crypto.randomBytes(8).toString("hex")}`;
    const encrypted = encryptSecret(plain);
    assert.ok(encrypted.startsWith("enc:v1:"));
    assert.notEqual(encrypted, plain);
    assert.equal(decryptSecret(encrypted), plain);

    const masked = maskSecret(plain);
    assert.ok(masked.includes("••••••"));
    assert.notEqual(masked, plain);
  });
});

test("12. Mock order mismatch is rejected", () => {
  const mock = createMockPaymentProvider();
  assert.equal(
    mock.verifyPaymentSignature({ orderId: "mock_ord_A", expectedOrderId: "mock_ord_B" }),
    false
  );
});
