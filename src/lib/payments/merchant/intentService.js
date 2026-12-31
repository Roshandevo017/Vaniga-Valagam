import crypto from "node:crypto";
import {
  getPlatformConfigRecord,
  upsertPlatformConfigRecord,
} from "@/lib/admin/platformConfigStore";
import { recordPlatformAudit } from "@/lib/admin/service";
import { isValidUuid } from "@/lib/branch/service";
import {
  CONFIRMATION_TYPES,
  MERCHANT_PROVIDERS,
  PAYMENT_INTENT_STATES,
} from "./constants";
import { resolveEffectiveBranchPaymentConfig } from "./configStore";
import { buildUpiDeepLink, createMerchantPaymentAdapter } from "./providers";
import {
  evaluateMerchantIntegrationAccess,
  MERCHANT_FEATURE_KEYS,
  safeRecordMerchantProviderError,
} from "@/lib/admin/merchantPaymentGovernance";
import {
  dequeueSyncRetry,
  enqueueSyncRetry,
  getMerchantPaymentMigrationState,
} from "./migrationState";
import {
  findNormalizedIntentByProviderRef,
  getNormalizedPaymentIntentById,
  listNormalizedIntentsForBusiness,
  listNormalizedIntentsForSale,
  upsertNormalizedPaymentIntent,
} from "./normalizedStore";

const INTENT_CATEGORY = "POS_PAY_INTENT";

function intentConfigKey(intentId) {
  return `PAY_INT:${intentId}`;
}

function saleIndexKey(saleId) {
  return `PAY_SALE_IDX:${saleId}`;
}

function bizIndexKey(businessId) {
  return `PAY_BIZ_IDX:${businessId}`;
}

function round2(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

export function generateTxnRef(prefix = "VV") {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const rand = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `${prefix}-${yy}${mm}${dd}-${rand}`;
}

async function appendIndex(key, intentId, maxLen = 200) {
  const rec = await getPlatformConfigRecord(key, { intentIds: [] });
  const list = Array.isArray(rec.value?.intentIds) ? rec.value.intentIds : [];
  if (!list.includes(intentId)) {
    const next = [intentId, ...list].slice(0, maxLen);
    await upsertPlatformConfigRecord({
      configKey: key,
      category: INTENT_CATEGORY,
      value: { intentIds: next },
    });
  }
}

export async function getPaymentIntentById(intentId) {
  if (!intentId || typeof intentId !== "string") return null;
  const mig = await getMerchantPaymentMigrationState().catch(() => ({ state: { normalizedReadPrimary: false, shadowReadEnabled: false } }));
  if (mig.state.normalizedReadPrimary) {
    const norm = await getNormalizedPaymentIntentById(intentId).catch(() => null);
    if (norm) return norm;
  }
  const rec = await getPlatformConfigRecord(intentConfigKey(intentId), null);
  const legacy = rec.exists && rec.value ? rec.value : null;
  if (mig.state.shadowReadEnabled && legacy) {
    getNormalizedPaymentIntentById(intentId)
      .then((norm) => {
        if (!norm) {
          safeRecordMerchantProviderError({
            module: "MERCHANT_SHADOW_READ",
            errorType: "SHADOW_MISSING_NORMALIZED",
            message: `Shadow read: intent ${intentId} missing in pos_payment_intents`,
            statusCode: 500,
          });
          return;
        }
        const normUuid = (u) => String(u || "").replace(/-/g, "").toLowerCase();
        const mismatch =
          norm.state !== legacy.state ||
          Math.abs(Number(norm.amount) - Number(legacy.amount)) > 0.01 ||
          normUuid(norm.businessId) !== normUuid(legacy.businessId) ||
          normUuid(norm.branchId) !== normUuid(legacy.branchId);
        if (mismatch) {
          safeRecordMerchantProviderError({
            module: "MERCHANT_SHADOW_READ",
            errorType: "SHADOW_MISMATCH",
            message: `Shadow read mismatch for intent ${intentId}: legacy(${legacy.state}/${legacy.amount}) vs normalized(${norm.state}/${norm.amount})`,
            statusCode: 500,
          });
        }
      })
      .catch(() => null);
  }
  return legacy;
}

async function saveIntent(intent, actorUserId = null) {
  await upsertPlatformConfigRecord({
    configKey: intentConfigKey(intent.id),
    category: INTENT_CATEGORY,
    value: intent,
    updatedByUserId: actorUserId,
  });
  // Dual-write into normalized pos_payment_intents when enabled by migration state
  const mig = await getMerchantPaymentMigrationState().catch(() => ({ state: { dualWriteEnabled: false } }));
  if (mig.state.dualWriteEnabled) {
    try {
      await upsertNormalizedPaymentIntent(intent);
      await dequeueSyncRetry({ entityType: "POS_PAYMENT_INTENT", entityId: intent.id });
    } catch (err) {
      await enqueueSyncRetry({
        entityType: "POS_PAYMENT_INTENT",
        entityId: intent.id,
        error: err?.message || "DUAL_WRITE_FAILED",
      });
    }
  }
  return intent;
}

export async function listPaymentIntentsForBusiness(businessId, { limit = 100 } = {}) {
  if (!isValidUuid(businessId)) return [];
  const mig = await getMerchantPaymentMigrationState().catch(() => ({ state: { normalizedReadPrimary: false } }));
  if (mig.state.normalizedReadPrimary) {
    return listNormalizedIntentsForBusiness(businessId, { limit });
  }
  const rec = await getPlatformConfigRecord(bizIndexKey(businessId), { intentIds: [] });
  const ids = (Array.isArray(rec.value?.intentIds) ? rec.value.intentIds : []).slice(0, limit);
  const results = await Promise.all(ids.map((id) => getPaymentIntentById(id)));
  return results.filter((item) => item && item.businessId === businessId);
}

export async function listPaymentIntentsForSale(saleId, businessId = null) {
  if (!isValidUuid(saleId)) return [];
  const mig = await getMerchantPaymentMigrationState().catch(() => ({ state: { normalizedReadPrimary: false } }));
  if (mig.state.normalizedReadPrimary && businessId) {
    return listNormalizedIntentsForSale(saleId, businessId);
  }
  const rec = await getPlatformConfigRecord(saleIndexKey(saleId), { intentIds: [] });
  const ids = Array.isArray(rec.value?.intentIds) ? rec.value.intentIds : [];
  const results = await Promise.all(ids.map((id) => getPaymentIntentById(id)));
  return results.filter((item) => item && (!businessId || item.businessId === businessId));
}

export async function createPosPaymentIntent(session, input, { fetchImpl = globalThis.fetch } = {}) {
  const businessId = session?.business?.id;
  if (!isValidUuid(businessId)) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Active business context required." };
  }

  const branchId = String(input?.branchId || "").trim();
  if (!isValidUuid(branchId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Valid branchId is required." };
  }

  const allowed = new Set((session.authorizedBranches || []).map((b) => b.id));
  if (!allowed.has(branchId)) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Branch is not authorized for your account." };
  }

  const amount = round2(Number(input?.amount || 0));
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Payment amount must be greater than zero." };
  }

  const method = String(input?.method || "UPI").trim().toUpperCase();
  const mode = String(input?.mode || "AUTO").trim().toUpperCase(); // "DYNAMIC_QR" | "STATIC_QR" | "TERMINAL" | "MANUAL" | "AUTO"
  const counterId = input?.counterId ? String(input.counterId).trim().slice(0, 64) : null;
  const terminalId = input?.terminalId ? String(input.terminalId).trim().slice(0, 80) : null;
  const saleOrderId = input?.saleOrderId && isValidUuid(input.saleOrderId) ? input.saleOrderId : null;
  const idempotencyKey = input?.idempotencyKey
    ? String(input.idempotencyKey).trim().slice(0, 80)
    : crypto.randomUUID();

  // Duplicate check via deterministic intent reuse when idempotencyKey matches an existing business intent
  const existingIntents = await listPaymentIntentsForBusiness(businessId, { limit: 100 });
  const dup = existingIntents.find((it) => it.idempotencyKey === idempotencyKey);
  if (dup) {
    return { ok: true, intent: dup, deduplicated: true };
  }

  const eff = await resolveEffectiveBranchPaymentConfig(businessId, branchId, {
    includeSecrets: true,
  });

  if (method === "UPI" && eff.enabledMethods.UPI === false) {
    return { ok: false, status: 422, code: "METHOD_DISABLED", message: "UPI payment is disabled in Payment Configuration." };
  }
  if (method === "DEBIT_CARD" && eff.enabledMethods.DEBIT_CARD === false) {
    return { ok: false, status: 422, code: "METHOD_DISABLED", message: "Debit Card payment is disabled." };
  }
  if (method === "CREDIT_CARD" && eff.enabledMethods.CREDIT_CARD === false) {
    return { ok: false, status: 422, code: "METHOD_DISABLED", message: "Credit Card payment is disabled." };
  }

  const intentId = crypto.randomUUID();
  const txnRef = generateTxnRef("VV");
  const now = new Date();
  const expiresInSeconds = eff.qrExpirySeconds || 300;
  const expiresAt = new Date(now.getTime() + expiresInSeconds * 1000).toISOString();

  const adapter = createMerchantPaymentAdapter({
    provider: eff.merchant.provider,
    environment: eff.merchant.environment,
    credentials: eff.merchant,
    fetchImpl,
  });

  const wantsDynamicQr =
    method === "UPI" &&
    (mode === "DYNAMIC_QR" || (mode === "AUTO" && eff.processingMode === "INTEGRATED" && eff.merchant.provider !== MERCHANT_PROVIDERS.NONE));

  const wantsTerminal =
    (method === "DEBIT_CARD" || method === "CREDIT_CARD" || method === "CARD") &&
    (mode === "TERMINAL" || (mode === "AUTO" && eff.processingMode === "INTEGRATED" && eff.capabilities.cardTerminal));

  let intent = {
    id: intentId,
    businessId,
    branchId,
    saleOrderId,
    counterId,
    terminalId,
    idempotencyKey,
    txnRef,
    method,
    amount,
    currency: session.business?.currency || "INR",
    provider: eff.merchant.provider,
    environment: eff.merchant.environment,
    merchantSource: eff.merchantSource,
    flowType: "MANUAL",
    state: PAYMENT_INTENT_STATES.PENDING,
    confirmationType: null,
    isSimulated: false,
    providerRef: null,
    providerPaymentId: null,
    qrImageUrl: null,
    qrPayload: null,
    staticUpiId: null,
    failureReason: null,
    latePayment: false,
    createdByUserId: session.user?.id || null,
    expiresAt,
    verifiedAt: null,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };

  if (wantsDynamicQr) {
    const access = await evaluateMerchantIntegrationAccess({
      businessId,
      branchId,
      provider: eff.merchant.provider,
      processingMode: eff.processingMode,
      hasValidMerchantConfig: adapter.configured,
      branchConfigValid: true,
      featureKey: MERCHANT_FEATURE_KEYS.DYNAMIC_UPI_QR,
    });
    if (!access.allowed) {
      return {
        ok: false,
        status: access.code === "INTEGRATION_SUSPENDED" ? 403 : 422,
        code: access.code || "INTEGRATION_RESTRICTED",
        message: access.message || "Dynamic UPI QR is currently restricted. Use Manual Mode fallback.",
      };
    }

    const qrRes = await adapter.createDynamicUpiQr({
      amount,
      currency: intent.currency,
      txnRef,
      expiresInSeconds,
      businessName: session.business?.name || "Vaniga Valagam Store",
      notes: {
        businessId,
        branchId,
        intentId,
        saleOrderId: saleOrderId || "",
      },
    });
    if (!qrRes.ok) {
      safeRecordMerchantProviderError({
        errorType: qrRes.code || "QR_CREATION_FAILED",
        message: `${eff.merchant.provider} QR error: ${qrRes.message}`,
        path: "/api/v1/pos/payments/intents",
      });
      return {
        ok: false,
        status: 422,
        code: qrRes.code || "QR_CREATION_FAILED",
        message: qrRes.message,
      };
    }
    intent.flowType = "DYNAMIC_UPI_QR";
    intent.providerRef = qrRes.providerRef;
    intent.qrImageUrl = qrRes.qrImageUrl || null;
    intent.qrPayload = qrRes.qrPayload || null;
    intent.expiresAt = qrRes.expiresAt || expiresAt;
    intent.isSimulated = Boolean(qrRes.isSimulated);
  } else if (method === "UPI") {
    intent.flowType = "STATIC_UPI_QR";
    intent.provider = MERCHANT_PROVIDERS.NONE;
    intent.staticUpiId = eff.staticUpi?.upiId || null;
    intent.qrImageUrl = eff.staticUpi?.qrImageUrl || null;
    intent.qrPayload = eff.staticUpi?.upiId
      ? buildUpiDeepLink({
          upiId: eff.staticUpi.upiId,
          payeeName: eff.staticUpi.payeeName || session.business?.name || "Merchant",
          amount,
          txnRef,
          note: `Bill ${txnRef}`,
        })
      : null;
  } else if (wantsTerminal) {
    const access = await evaluateMerchantIntegrationAccess({
      businessId,
      branchId,
      provider: eff.merchant.provider,
      processingMode: eff.processingMode,
      hasValidMerchantConfig: adapter.configured,
      branchConfigValid: true,
      featureKey: MERCHANT_FEATURE_KEYS.CARD_TERMINAL,
    });
    if (!access.allowed) {
      return {
        ok: false,
        status: access.code === "INTEGRATION_SUSPENDED" ? 403 : 422,
        code: access.code || "INTEGRATION_RESTRICTED",
        message: access.message || "Card terminal integration is restricted. Use standalone EDC manual fallback.",
      };
    }

    const mappedTerminal = eff.terminals.find((t) =>
      terminalId ? t.terminalId === terminalId : counterId ? t.counterId === counterId && t.isActive : t.isActive
    );
    const termRes = await adapter.initiateCardTerminal({
      terminalId: mappedTerminal?.terminalId || terminalId,
      amount,
      txnRef,
    });
    if (!termRes.ok) {
      safeRecordMerchantProviderError({
        errorType: termRes.code || "TERMINAL_ERROR",
        message: `${eff.merchant.provider} terminal error: ${termRes.message}`,
        path: "/api/v1/pos/payments/intents",
      });
      return {
        ok: false,
        status: 422,
        code: termRes.code || "TERMINAL_ERROR",
        message: termRes.message,
      };
    }
    intent.flowType = "CARD_TERMINAL";
    intent.terminalId = termRes.terminalId || mappedTerminal?.terminalId || terminalId;
    intent.providerRef = termRes.providerRef;
    intent.state = PAYMENT_INTENT_STATES.PROCESSING;
    intent.isSimulated = Boolean(termRes.isSimulated);
  } else {
    intent.flowType = "MANUAL";
    intent.provider = MERCHANT_PROVIDERS.NONE;
  }

  await saveIntent(intent, session.user?.id || null);
  await appendIndex(bizIndexKey(businessId), intentId, 200);
  if (saleOrderId) {
    await appendIndex(saleIndexKey(saleOrderId), intentId, 50);
  }

  return { ok: true, intent, deduplicated: false };
}

export async function refreshAndVerifyPaymentIntent(session, intentId, { fetchImpl = globalThis.fetch } = {}) {
  const businessId = session?.business?.id;
  const intent = await getPaymentIntentById(intentId);
  if (!intent) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Payment intent not found." };
  }
  if (intent.businessId !== businessId) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Access denied to this payment intent." };
  }

  // Already terminal state
  if (
    [
      PAYMENT_INTENT_STATES.SUCCESS,
      PAYMENT_INTENT_STATES.CANCELLED,
      PAYMENT_INTENT_STATES.REFUNDED,
    ].includes(intent.state)
  ) {
    return { ok: true, intent };
  }

  const nowMs = Date.now();
  const expired = intent.expiresAt && nowMs > new Date(intent.expiresAt).getTime();

  // Check provider server-to-server if dynamic QR
  if (intent.flowType === "DYNAMIC_UPI_QR" && intent.providerRef && !intent.isSimulated) {
    const eff = await resolveEffectiveBranchPaymentConfig(businessId, intent.branchId, {
      includeSecrets: true,
    });
    const adapter = createMerchantPaymentAdapter({
      provider: intent.provider,
      environment: intent.environment,
      credentials: eff.merchant,
      fetchImpl,
    });
    const check = await adapter.verifyDynamicQrStatus(intent.providerRef);
    if (check.ok && check.state === PAYMENT_INTENT_STATES.SUCCESS) {
      intent.state = PAYMENT_INTENT_STATES.SUCCESS;
      intent.confirmationType = CONFIRMATION_TYPES.PROVIDER_VERIFIED;
      intent.providerPaymentId = check.providerPaymentId || null;
      intent.verifiedAt = new Date().toISOString();
      intent.latePayment = Boolean(expired);
      intent.updatedAt = new Date().toISOString();
      await saveIntent(intent, session.user?.id || null);
      return { ok: true, intent };
    }
    if (check.ok && check.state === PAYMENT_INTENT_STATES.FAILED) {
      intent.state = PAYMENT_INTENT_STATES.FAILED;
      intent.failureReason = check.failureReason || "Payment failed.";
      intent.updatedAt = new Date().toISOString();
      await saveIntent(intent, session.user?.id || null);
      return { ok: true, intent };
    }
  }

  if (expired && [PAYMENT_INTENT_STATES.PENDING, PAYMENT_INTENT_STATES.PROCESSING].includes(intent.state)) {
    intent.state = PAYMENT_INTENT_STATES.EXPIRED;
    intent.updatedAt = new Date().toISOString();
    await saveIntent(intent, session.user?.id || null);
  }

  return { ok: true, intent };
}

export async function updatePaymentIntentAction(session, intentId, body, { fetchImpl = globalThis.fetch } = {}) {
  const businessId = session?.business?.id;
  const intent = await getPaymentIntentById(intentId);
  if (!intent) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Payment intent not found." };
  }
  if (intent.businessId !== businessId) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Access denied to this payment intent." };
  }

  const action = String(body?.action || "").trim().toUpperCase();
  const now = new Date().toISOString();

  if (action === "CANCEL") {
    if (intent.state === PAYMENT_INTENT_STATES.SUCCESS) {
      return { ok: false, status: 409, code: "ALREADY_PAID", message: "Cannot cancel a completed payment." };
    }
    intent.state = PAYMENT_INTENT_STATES.CANCELLED;
    intent.updatedAt = now;
    await saveIntent(intent, session.user?.id || null);
    return { ok: true, intent };
  }

  if (action === "MANUAL_CONFIRM") {
    if (intent.state === PAYMENT_INTENT_STATES.SUCCESS) {
      return { ok: true, intent, deduplicated: true };
    }
    if (intent.state === PAYMENT_INTENT_STATES.CANCELLED) {
      return { ok: false, status: 409, code: "INTENT_CANCELLED", message: "Cancelled payment cannot be confirmed." };
    }
    const refNo = body?.referenceNumber ? String(body.referenceNumber).trim().slice(0, 80) : intent.txnRef;
    intent.state = PAYMENT_INTENT_STATES.SUCCESS;
    intent.confirmationType = CONFIRMATION_TYPES.MANUAL_CONFIRMED;
    intent.providerPaymentId = refNo;
    intent.verifiedAt = now;
    intent.updatedAt = now;
    intent.failureReason = null;
    await saveIntent(intent, session.user?.id || null);

    await recordPlatformAudit({
      actorUserId: session.user?.id || null,
      action: "POS_PAYMENT_MANUAL_CONFIRMED",
      targetType: "PAYMENT_INTENT",
      targetId: intent.id,
      businessName: session.business?.name || null,
      summary: `Manually confirmed ${intent.method} payment of ₹${intent.amount} (Ref: ${refNo})`,
      metadata: {
        branchId: intent.branchId,
        amount: intent.amount,
        method: intent.method,
        txnRef: intent.txnRef,
        referenceNumber: refNo,
        confirmationType: CONFIRMATION_TYPES.MANUAL_CONFIRMED,
      },
    });
    return { ok: true, intent };
  }

  if (action === "SIMULATE_SANDBOX") {
    if (!intent.isSimulated || process.env.NODE_ENV === "production") {
      return {
        ok: false,
        status: 403,
        code: "SANDBOX_ONLY",
        message: "Simulation is allowed strictly on development sandbox payment intents.",
      };
    }
    const outcome = String(body?.outcome || "SUCCESS").toUpperCase();
    if (outcome === "FAILED") {
      intent.state = PAYMENT_INTENT_STATES.FAILED;
      intent.failureReason = "Simulated failure in development sandbox.";
    } else if (outcome === "EXPIRED") {
      intent.state = PAYMENT_INTENT_STATES.EXPIRED;
    } else {
      intent.state = PAYMENT_INTENT_STATES.SUCCESS;
      intent.confirmationType = CONFIRMATION_TYPES.SIMULATED_DEV;
      intent.providerPaymentId = `MOCK-PAY-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
      intent.verifiedAt = now;
    }
    intent.updatedAt = now;
    await saveIntent(intent, session.user?.id || null);
    return { ok: true, intent };
  }

  if (action === "REGENERATE") {
    return createPosPaymentIntent(
      session,
      {
        branchId: intent.branchId,
        saleOrderId: intent.saleOrderId,
        counterId: intent.counterId,
        terminalId: intent.terminalId,
        method: intent.method,
        amount: intent.amount,
        mode: intent.flowType === "DYNAMIC_UPI_QR" ? "DYNAMIC_QR" : intent.flowType === "STATIC_UPI_QR" ? "STATIC_QR" : "MANUAL",
      },
      { fetchImpl }
    );
  }

  return { ok: false, status: 422, code: "INVALID_ACTION", message: "Unsupported payment intent action." };
}

/**
 * Handles merchant-level webhook confirmation for a business POS intent.
 * Caller must verify HMAC signature before invoking state transition.
 */
export async function applyVerifiedWebhookToIntent({
  businessId,
  provider = null,
  providerRef,
  providerPaymentId,
  amount,
  currency = "INR",
  status = "SUCCESS",
  failureReason = null,
}) {
  const intents = await listPaymentIntentsForBusiness(businessId, { limit: 200 });
  let intent = intents.find((it) => it.providerRef === providerRef);
  if (!intent && provider && providerRef) {
    intent = await findNormalizedIntentByProviderRef(businessId, provider, providerRef).catch(() => null);
  }
  if (!intent) {
    return { ok: false, status: 404, code: "INTENT_NOT_FOUND", message: "No matching payment intent for provider reference." };
  }
  if (intent.state === PAYMENT_INTENT_STATES.SUCCESS) {
    return { ok: true, intent, duplicate: true };
  }
  if (Number.isFinite(Number(amount)) && Math.abs(Number(amount) - Number(intent.amount)) > 0.01) {
    return { ok: false, status: 422, code: "AMOUNT_MISMATCH", message: "Webhook amount does not match payment intent amount." };
  }
  if (currency && intent.currency && String(currency).toUpperCase() !== String(intent.currency).toUpperCase()) {
    return { ok: false, status: 422, code: "CURRENCY_MISMATCH", message: "Webhook currency does not match payment intent currency." };
  }

  const now = new Date().toISOString();
  const isExpired = intent.expiresAt && Date.now() > new Date(intent.expiresAt).getTime();

  if (String(status).toUpperCase() === "SUCCESS") {
    intent.state = PAYMENT_INTENT_STATES.SUCCESS;
    intent.confirmationType = CONFIRMATION_TYPES.PROVIDER_VERIFIED;
    intent.providerPaymentId = providerPaymentId || null;
    intent.verifiedAt = now;
    intent.latePayment = Boolean(isExpired);
    intent.failureReason = null;
  } else {
    intent.state = PAYMENT_INTENT_STATES.FAILED;
    intent.failureReason = failureReason || "Payment failed at provider.";
  }
  intent.updatedAt = now;
  await saveIntent(intent, null);

  return { ok: true, intent, duplicate: false, latePayment: intent.latePayment };
}
