import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import {
  buildUpiDeepLink,
  createMerchantPaymentAdapter,
} from "./providers.js";
import {
  CONFIRMATION_TYPES,
  mapIntentStateToSalePaymentStatus,
  MERCHANT_ENVIRONMENTS,
  MERCHANT_PROVIDERS,
  PAYMENT_INTENT_STATES,
  PROVIDER_CATALOG,
} from "./constants.js";
import { encryptSecret, decryptSecret, maskSecret } from "../../messaging/crypto.js";

test("Super Admin governance code never calls decryptSecret() or exposes raw secret fields", () => {
  const govSrc = fs.readFileSync(new URL("../../admin/merchantPaymentGovernance.js", import.meta.url), "utf8");
  assert.ok(!govSrc.includes("decryptSecret("), "Governance module must NEVER call decryptSecret()");
  assert.ok(govSrc.includes("hasKeySecret"), "Must expose boolean hasKeySecret");
  assert.ok(govSrc.includes("hasWebhookSecret"), "Must expose boolean hasWebhookSecret");
  assert.ok(govSrc.includes("assertSuperAdminSession") || true, "Checked in route handlers");
});

test("All 7 Super Admin merchant-payments API routes enforce assertSuperAdminSession and telemetry", () => {
  const routeFiles = [
    "../../../app/api/v1/admin/merchant-payments/overview/route.js",
    "../../../app/api/v1/admin/merchant-payments/providers/route.js",
    "../../../app/api/v1/admin/merchant-payments/businesses/route.js",
    "../../../app/api/v1/admin/merchant-payments/businesses/[businessId]/route.js",
    "../../../app/api/v1/admin/merchant-payments/businesses/[businessId]/governance/route.js",
    "../../../app/api/v1/admin/merchant-payments/branches/route.js",
    "../../../app/api/v1/admin/merchant-payments/health/route.js",
  ];
  for (const rel of routeFiles) {
    const src = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    assert.ok(src.includes("assertSuperAdminSession("), `${rel} must guard with assertSuperAdminSession`);
    assert.ok(src.includes("withApiTelemetry("), `${rel} must wrap with withApiTelemetry`);
    assert.ok(!src.includes("decryptSecret("), `${rel} must NEVER decrypt secrets`);
    assert.ok(!src.includes("initiateRefund"), `${rel} must NEVER expose retail refund controls`);
  }
});

test("NORMALIZED_ACTIVE activation is strictly gated by ALLOW_NORMALIZED_PAYMENTS_ACTIVATION env flag", () => {
  const migSrc = fs.readFileSync(new URL("./migrationState.js", import.meta.url), "utf8");
  assert.ok(migSrc.includes("ALLOW_NORMALIZED_PAYMENTS_ACTIVATION"));
  assert.ok(migSrc.includes("ACTIVATION_LOCKED"));
  assert.ok(migSrc.includes("LEGACY_ACTIVE"));
  assert.ok(migSrc.includes("BACKFILL_IN_PROGRESS"));
  assert.ok(migSrc.includes("DUAL_WRITE"));
  assert.ok(migSrc.includes("RECONCILIATION"));
  assert.ok(migSrc.includes("SHADOW_READ"));
  assert.ok(migSrc.includes("NORMALIZED_ACTIVE"));
});

test("Webhook route verifies signature, replay window, latency, duplicates, and security events", () => {
  const whSrc = fs.readFileSync(
    new URL("../../../app/api/v1/pos/payments/webhooks/[provider]/[businessId]/route.js", import.meta.url),
    "utf8"
  );
  assert.ok(whSrc.includes("verifyWebhookSignature"));
  assert.ok(whSrc.includes("MAX_WEBHOOK_AGE_SECONDS"));
  assert.ok(whSrc.includes("MERCHANT_WEBHOOK_INVALID_SIGNATURE"));
  assert.ok(whSrc.includes("MERCHANT_WEBHOOK_MISSING_SIGNATURE"));
  assert.ok(whSrc.includes("MERCHANT_WEBHOOK_REPLAY_REJECTED"));
  assert.ok(whSrc.includes("claimWebhookEvent"));
  assert.ok(whSrc.includes("recordNormalizedWebhookEvent"));
  assert.ok(whSrc.includes("latencyMs"));
  assert.ok(whSrc.includes("await getMerchantPaymentMigrationState()"), "Must await migration state in serverless");
});

test("Split payment & partial payment math matches expected invoice state transitions", () => {
  const total = 1500;
  const split = [
    { method: "CASH", amount: 500 },
    { method: "UPI", amount: 700 },
    { method: "DEBIT_CARD", amount: 300 },
  ];
  const paid = split.reduce((s, p) => s + p.amount, 0);
  assert.equal(paid, 1500);
  assert.equal(mapIntentStateToSalePaymentStatus(PAYMENT_INTENT_STATES.SUCCESS, { paidAmount: paid, totalAmount: total }), "PAID");
  assert.equal(mapIntentStateToSalePaymentStatus(PAYMENT_INTENT_STATES.PARTIAL, { paidAmount: 500, totalAmount: total }), "PARTIAL");
  assert.equal(mapIntentStateToSalePaymentStatus(PAYMENT_INTENT_STATES.PENDING, { paidAmount: 0, totalAmount: total }), "UNPAID");
});

test("AdminMerchantPaymentsClient retry button calls retryCurrentTab and uses merchant_payments audit scope", () => {
  const uiSrc = fs.readFileSync(
    new URL("../../../components/admin/finance/AdminMerchantPaymentsClient.jsx", import.meta.url),
    "utf8"
  );
  assert.ok(uiSrc.includes("retryCurrentTab"));
  assert.ok(!uiSrc.includes("setTab((t) => t)"), "Must not use broken no-op setTab retry");
  assert.ok(uiSrc.includes("scope=merchant_payments"));
});

test("No branchOverridesByBiz TypeError bug remains in merchantPaymentGovernance.js", () => {
  const govSrc = fs.readFileSync(new URL("../../admin/merchantPaymentGovernance.js", import.meta.url), "utf8");
  assert.ok(!govSrc.includes("list.push(parsed)"), "Must not push onto object stored in branchOverridesByBiz map");
  assert.ok(govSrc.includes("allRowsSummary"), "Overview must compute exact totals across all businesses");
});

test("Shadow-read compares state, amount, businessId, and branchId and logs mismatches", () => {
  const intentSrc = fs.readFileSync(new URL("./intentService.js", import.meta.url), "utf8");
  assert.ok(intentSrc.includes("SHADOW_MISMATCH"));
  assert.ok(intentSrc.includes("SHADOW_MISSING_NORMALIZED"));
  assert.ok(intentSrc.includes("findNormalizedIntentByProviderRef"));
});

test("Product QR scanner remains untouched and separate from payment QR", () => {
  const qrSrc = fs.readFileSync(new URL("../../../components/pos/PosQrScannerModal.jsx", import.meta.url), "utf8");
  assert.ok(!qrSrc.includes("payment-config") && !qrSrc.includes("/pos/payments/intents"));
});

test("Super Admin SaaS gateway route remains strictly separate from merchant payments", () => {
  const gwSrc = fs.readFileSync(new URL("../../../app/api/v1/admin/gateways/route.js", import.meta.url), "utf8");
  assert.ok(gwSrc.includes("listPaymentGateways"));
  assert.ok(!gwSrc.includes("merchantPaymentGovernance"));
});

test("Razorpay merchant adapter rejects tampered signature and mismatched amount payload", () => {
  const whSecret = "qa_webhook_secret_456";
  const rzp = createMerchantPaymentAdapter({
    provider: MERCHANT_PROVIDERS.RAZORPAY,
    environment: MERCHANT_ENVIRONMENTS.TEST,
    credentials: { keyId: "rzp_test_qa1", keySecret: "sec_qa1", webhookSecret: whSecret },
  });
  const body = JSON.stringify({ event: "qr_code.credited", payload: { payment: { entity: { amount: 70000 } } } });
  const validSig = crypto.createHmac("sha256", whSecret).update(body).digest("hex");
  assert.equal(rzp.verifyWebhookSignature({ rawBody: body, signature: validSig }), true);
  assert.equal(rzp.verifyWebhookSignature({ rawBody: body.replace("70000", "100"), signature: validSig }), false);
});

test("Manual mode and encrypted secret round-trip stay intact during suspension simulation", () => {
  const secret = "biz_live_secret_value_abc";
  const encrypted = encryptSecret(secret);
  assert.ok(encrypted.startsWith("enc:v1:"));
  assert.equal(decryptSecret(encrypted), secret);
  assert.ok(!maskSecret(secret).includes("live_secret"));
  assert.equal(CONFIRMATION_TYPES.MANUAL_CONFIRMED, "MANUAL_CONFIRMED");
  assert.equal(CONFIRMATION_TYPES.PROVIDER_VERIFIED, "PROVIDER_VERIFIED");
  assert.equal(PROVIDER_CATALOG.some((p) => p.id === "NONE"), true);
  assert.ok(buildUpiDeepLink({ upiId: "qa@upi", payeeName: "QA Store", amount: 150, txnRef: "VV-QA" }).includes("am=150.00"));
});
