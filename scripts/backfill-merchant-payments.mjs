#!/usr/bin/env node
/**
 * Idempotent, restartable backfill script for migrating legacy merchant payment
 * intents (platform_configs PAY_INT:*) and recoverable webhook metadata (RZP_WH:*)
 * into normalized pos_payment_intents and merchant_webhook_events tables.
 *
 * SAFETY:
 * - Never deletes legacy platform_configs records.
 * - Never fabricates missing historical records.
 * - Safe to re-run (skips already-migrated rows by ID / unique key).
 * - Supports --dry-run (default) and --apply flags.
 *
 * Usage:
 *   node scripts/backfill-merchant-payments.mjs --dry-run
 *   node scripts/backfill-merchant-payments.mjs --apply
 */

import { getApps, initializeApp, cert } from "firebase-admin/app";
import { getDataConnect } from "firebase-admin/data-connect";
import fs from "node:fs";
import path from "node:path";

function initDc() {
  if (getApps().length === 0) {
    const credPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
    if (credPath && fs.existsSync(credPath)) {
      const sa = JSON.parse(fs.readFileSync(credPath, "utf8"));
      initializeApp({ credential: cert(sa), projectId: sa.project_id || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "vaiga-valagam" });
    } else {
      initializeApp({ projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "vaiga-valagam" });
    }
  }
  return getDataConnect({
    serviceId: process.env.FIREBASE_DATACONNECT_SERVICE_ID || "vanigavalagam",
    location: process.env.FIREBASE_DATACONNECT_LOCATION || "us-east4",
  });
}

const dc = initDc();

async function executeAdminGraphql(query, variables = {}) {
  const result = await dc.executeGraphql(query, { variables });
  if (Array.isArray(result.errors) && result.errors.length > 0) {
    throw new Error(result.errors[0].message || "Data Connect query failed.");
  }
  return result.data;
}

const APPLY = process.argv.includes("--apply");
const DRY_RUN = !APPLY;

const Q_LEGACY_INTENTS = `
  query ListLegacyPayIntents {
    platformConfigs(where: { category: { eq: "POS_PAY_INTENT" } }, limit: 5000) {
      configKey
      valueJson
      createdAt
      updatedAt
    }
  }
`;

const Q_LEGACY_WEBHOOKS = `
  query ListLegacyWebhooks {
    platformConfigs(where: { category: { eq: "WEBHOOK_IDEMPOTENCY" } }, limit: 5000) {
      configKey
      valueJson
      createdAt
      updatedAt
    }
  }
`;

const Q_EXISTING_INTENT = `
  query CheckExistingIntent($id: UUID!) {
    posPaymentIntent(id: $id) { id }
  }
`;

const M_INSERT_INTENT = `
  mutation BackfillPosPaymentIntent(
    $id: UUID!
    $businessId: UUID!
    $branchId: UUID!
    $saleOrderId: UUID
    $counterId: String
    $terminalId: String
    $idempotencyKey: String!
    $txnRef: String!
    $method: String!
    $flowType: String!
    $provider: String!
    $environment: String!
    $merchantSource: String
    $amount: Float!
    $currency: String!
    $state: String!
    $confirmationType: String
    $reconciliationState: String!
    $isSimulated: Boolean!
    $latePayment: Boolean!
    $providerRef: String
    $providerPaymentId: String
    $staticUpiId: String
    $failureReason: String
    $createdByUserId: UUID
    $expiresAt: Timestamp
    $verifiedAt: Timestamp
    $createdAt: Timestamp!
    $updatedAt: Timestamp!
  ) {
    posPaymentIntent_insert(
      data: {
        id: $id
        businessId: $businessId
        branchId: $branchId
        saleOrderId: $saleOrderId
        counterId: $counterId
        terminalId: $terminalId
        idempotencyKey: $idempotencyKey
        txnRef: $txnRef
        method: $method
        flowType: $flowType
        provider: $provider
        environment: $environment
        merchantSource: $merchantSource
        amount: $amount
        currency: $currency
        state: $state
        confirmationType: $confirmationType
        reconciliationState: $reconciliationState
        isSimulated: $isSimulated
        latePayment: $latePayment
        providerRef: $providerRef
        providerPaymentId: $providerPaymentId
        staticUpiId: $staticUpiId
        failureReason: $failureReason
        createdByUserId: $createdByUserId
        expiresAt: $expiresAt
        verifiedAt: $verifiedAt
        createdAt: $createdAt
        updatedAt: $updatedAt
      }
    )
  }
`;

const M_INSERT_WEBHOOK = `
  mutation BackfillWebhookEvent(
    $businessId: UUID!
    $provider: String!
    $providerEventId: String!
    $eventType: String!
    $status: String!
    $errorCode: String
    $providerRef: String
    $receivedAt: Timestamp!
    $processedAt: Timestamp
  ) {
    merchantWebhookEvent_insert(
      data: {
        businessId: $businessId
        provider: $provider
        providerEventId: $providerEventId
        eventType: $eventType
        status: $status
        errorCode: $errorCode
        providerRef: $providerRef
        receivedAt: $receivedAt
        processedAt: $processedAt
      }
    )
  }
`;

function isUuid(s) {
  return /^(?:[0-9a-f]{32}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(String(s || "").trim());
}

async function run() {
  console.log(`[backfill-merchant-payments] Mode: ${DRY_RUN ? "DRY-RUN (no writes)" : "APPLY"}`);
  const summary = {
    intentsDiscovered: 0,
    intentsInserted: 0,
    intentsSkipped: 0,
    intentsFailed: 0,
    webhooksDiscovered: 0,
    webhooksInserted: 0,
    webhooksSkippedUnrecoverable: 0,
    webhooksFailed: 0,
  };

  const intentData = await executeAdminGraphql(Q_LEGACY_INTENTS, {});
  const intentRows = (intentData?.platformConfigs || []).filter((r) =>
    String(r.configKey || "").startsWith("PAY_INT:")
  );
  summary.intentsDiscovered = intentRows.length;

  for (const row of intentRows) {
    let it;
    try {
      it = JSON.parse(row.valueJson || "{}");
    } catch {
      summary.intentsFailed += 1;
      continue;
    }
    if (!isUuid(it.id) || !isUuid(it.businessId) || !isUuid(it.branchId)) {
      console.log(`[dry-run] Skipping invalid/incomplete intent row ${row.configKey}:`, {
        hasId: isUuid(it.id),
        hasBusinessId: isUuid(it.businessId),
        hasBranchId: isUuid(it.branchId),
        state: it.state || null,
        amount: it.amount ?? null,
      });
      summary.intentsFailed += 1;
      continue;
    }
    try {
      const existing = await executeAdminGraphql(Q_EXISTING_INTENT, { id: it.id });
      if (existing?.posPaymentIntent?.id) {
        summary.intentsSkipped += 1;
        continue;
      }
      if (DRY_RUN) {
        summary.intentsInserted += 1;
        continue;
      }
      await executeAdminGraphql(M_INSERT_INTENT, {
        id: it.id,
        businessId: it.businessId,
        branchId: it.branchId,
        saleOrderId: isUuid(it.saleOrderId) ? it.saleOrderId : null,
        counterId: it.counterId || null,
        terminalId: it.terminalId || null,
        idempotencyKey: String(it.idempotencyKey || it.id).slice(0, 80),
        txnRef: String(it.txnRef || `VV-LEGACY-${it.id.slice(0, 8)}`).slice(0, 60),
        method: String(it.method || "UPI").slice(0, 30),
        flowType: String(it.flowType || "MANUAL").slice(0, 30),
        provider: String(it.provider || "NONE").slice(0, 40),
        environment: String(it.environment || "TEST").slice(0, 12),
        merchantSource: it.merchantSource || null,
        amount: Number(it.amount || 0),
        currency: String(it.currency || "INR").slice(0, 3),
        state: String(it.state || "PENDING").slice(0, 20),
        confirmationType: it.confirmationType || null,
        reconciliationState: it.state === "SUCCESS" ? "RECONCILED" : "PENDING",
        isSimulated: Boolean(it.isSimulated),
        latePayment: Boolean(it.latePayment),
        providerRef: it.providerRef || null,
        providerPaymentId: it.providerPaymentId || null,
        staticUpiId: it.staticUpiId || null,
        failureReason: it.failureReason ? String(it.failureReason).slice(0, 300) : null,
        createdByUserId: isUuid(it.createdByUserId) ? it.createdByUserId : null,
        expiresAt: it.expiresAt || null,
        verifiedAt: it.verifiedAt || null,
        createdAt: it.createdAt || row.createdAt || new Date().toISOString(),
        updatedAt: it.updatedAt || row.updatedAt || new Date().toISOString(),
      });
      summary.intentsInserted += 1;
    } catch (err) {
      summary.intentsFailed += 1;
      console.error(`Failed intent ${it.id}:`, err?.message || err);
    }
  }

  const whData = await executeAdminGraphql(Q_LEGACY_WEBHOOKS, {});
  const whRows = whData?.platformConfigs || [];
  summary.webhooksDiscovered = whRows.length;

  for (const row of whRows) {
    let wh;
    try {
      wh = JSON.parse(row.valueJson || "{}");
    } catch {
      summary.webhooksSkippedUnrecoverable += 1;
      continue;
    }
    const parts = String(wh.eventKey || "").split(":");
    // POS_WH:<businessId>:<provider>:<eventId>
    const businessId = parts[0] === "POS_WH" && isUuid(parts[1]) ? parts[1] : null;
    if (!businessId) {
      // SaaS subscription webhooks or legacy entries without businessId are preserved in platform_configs
      summary.webhooksSkippedUnrecoverable += 1;
      continue;
    }
    if (DRY_RUN) {
      summary.webhooksInserted += 1;
      continue;
    }
    try {
      await executeAdminGraphql(M_INSERT_WEBHOOK, {
        businessId,
        provider: String(wh.provider || parts[2] || "UNKNOWN").slice(0, 40),
        providerEventId: String(parts.slice(3).join(":") || row.configKey).slice(0, 160),
        eventType: String(wh.eventName || "payment.updated").slice(0, 80),
        status: String(wh.status || "PROCESSED").slice(0, 30),
        errorCode: wh.error ? String(wh.error).slice(0, 80) : null,
        providerRef: wh.orderId || null,
        receivedAt: wh.claimedAt || row.createdAt || new Date().toISOString(),
        processedAt: wh.processedAt || null,
      });
      summary.webhooksInserted += 1;
    } catch (err) {
      // Duplicate unique key means already migrated
      if (String(err?.message || "").toLowerCase().includes("unique")) {
        summary.webhooksSkippedUnrecoverable += 1;
      } else {
        summary.webhooksFailed += 1;
      }
    }
  }

  console.log("[backfill-merchant-payments] Summary:", JSON.stringify(summary, null, 2));

  // Post-backfill reconciliation verification against normalized tables
  const reconData = await executeAdminGraphql(
    `query ReconNormalized {
      posPaymentIntents(limit: 5000) { id businessId branchId amount currency state }
      merchantWebhookEvents(limit: 5000) { id businessId provider providerEventId status }
    }`,
    {}
  );
  const normIntents = reconData?.posPaymentIntents || [];
  const normWebhooks = reconData?.merchantWebhookEvents || [];
  const legacyAmountSum = intentRows.reduce((s, r) => {
    try {
      const it = JSON.parse(r.valueJson || "{}");
      return isUuid(it.id) && isUuid(it.businessId) && isUuid(it.branchId) ? s + Number(it.amount || 0) : s;
    } catch {
      return s;
    }
  }, 0);
  const normAmountSum = normIntents.reduce((s, it) => s + Number(it.amount || 0), 0);
  console.log(
    "[backfill-merchant-payments] Reconciliation:",
    JSON.stringify(
      {
        normalizedIntentCount: normIntents.length,
        normalizedWebhookCount: normWebhooks.length,
        legacyValidAmountSum: Math.round(legacyAmountSum * 100) / 100,
        normalizedAmountSum: Math.round(normAmountSum * 100) / 100,
        amountMatched: Math.abs(legacyAmountSum - normAmountSum) < 0.01,
      },
      null,
      2
    )
  );
}

run().catch((err) => {
  console.error("[backfill-merchant-payments] Fatal error:", err);
  process.exit(1);
});
