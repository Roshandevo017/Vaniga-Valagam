import crypto from "node:crypto";
import {
  getPlatformConfigRecord,
  upsertPlatformConfigRecord,
} from "@/lib/admin/platformConfigStore";
import { recordPlatformAudit } from "@/lib/admin/service";
import { isValidUuid } from "@/lib/branch/service";
import { decryptSecret, encryptSecret, maskSecret } from "@/lib/messaging/crypto";
import {
  getDefaultEnabledMethods,
  getProviderMeta,
  MERCHANT_ENVIRONMENTS,
  MERCHANT_PROVIDERS,
  PROCESSING_MODES,
  PROVIDER_CATALOG,
} from "./constants";
import { createMerchantPaymentAdapter } from "./providers";

const BIZ_CATEGORY = "BIZ_PAYMENT_CFG";

function businessConfigKey(businessId) {
  return `BIZ_POS_PAYMENT_CFG:${businessId}`;
}

function branchConfigKey(businessId, branchId) {
  return `BR_POS_PAY_CFG:${businessId.slice(0, 8)}:${branchId}`;
}

function cleanText(val, maxLen = 120) {
  if (val === null || val === undefined) return "";
  return String(val).trim().slice(0, maxLen);
}

function isValidUpiId(upiId) {
  if (!upiId) return true;
  return /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,32}$/.test(String(upiId).trim());
}

function defaultBusinessPaymentConfig() {
  return {
    processingMode: PROCESSING_MODES.MANUAL,
    enabledMethods: getDefaultEnabledMethods(),
    qrExpirySeconds: 300,
    staticUpi: {
      upiId: "",
      payeeName: "",
      qrImageUrl: "",
    },
    merchant: {
      provider: MERCHANT_PROVIDERS.NONE,
      environment: MERCHANT_ENVIRONMENTS.TEST,
      merchantId: "",
      keyId: "",
      keySecret: "",
      webhookSecret: "",
      connectionStatus: "DISCONNECTED",
      lastTestStatus: null,
      lastTestMessage: null,
      lastSyncedAt: null,
      isConnected: false,
    },
  };
}

function defaultBranchPaymentConfig() {
  return {
    inheritBusinessConfig: true,
    processingMode: null,
    enabledMethods: null,
    staticUpi: {
      upiId: "",
      payeeName: "",
      qrImageUrl: "",
    },
    merchantOverride: {
      enabled: false,
      provider: MERCHANT_PROVIDERS.NONE,
      environment: MERCHANT_ENVIRONMENTS.TEST,
      merchantId: "",
      keyId: "",
      keySecret: "",
      webhookSecret: "",
      connectionStatus: "DISCONNECTED",
      lastSyncedAt: null,
      isConnected: false,
    },
    counters: [],
    terminals: [],
  };
}

function decryptMerchantBlock(block) {
  if (!block || typeof block !== "object") return block;
  return {
    ...block,
    keySecret: decryptSecret(block.keySecret || ""),
    webhookSecret: decryptSecret(block.webhookSecret || ""),
  };
}

function maskMerchantBlock(block) {
  if (!block || typeof block !== "object") return block;
  const decryptedSecret = decryptSecret(block.keySecret || "");
  const decryptedWebhook = decryptSecret(block.webhookSecret || "");
  return {
    ...block,
    keySecret: "",
    hasKeySecret: Boolean(decryptedSecret),
    keySecretMasked: decryptedSecret ? maskSecret(decryptedSecret) : "",
    webhookSecret: "",
    hasWebhookSecret: Boolean(decryptedWebhook),
    webhookSecretMasked: decryptedWebhook ? maskSecret(decryptedWebhook) : "",
  };
}

export function maskBusinessPaymentConfig(cfg) {
  const meta = getProviderMeta(cfg?.merchant?.provider || MERCHANT_PROVIDERS.NONE);
  return {
    ...cfg,
    merchant: maskMerchantBlock(cfg?.merchant || defaultBusinessPaymentConfig().merchant),
    providerMeta: meta,
    capabilities: meta.capabilities,
  };
}

export function maskBranchPaymentConfig(cfg) {
  const overrideMeta = getProviderMeta(cfg?.merchantOverride?.provider || MERCHANT_PROVIDERS.NONE);
  return {
    ...cfg,
    merchantOverride: maskMerchantBlock(cfg?.merchantOverride || defaultBranchPaymentConfig().merchantOverride),
    overrideProviderMeta: overrideMeta,
  };
}

function mergeEnabledMethods(base, patch) {
  const defaults = getDefaultEnabledMethods();
  const out = { ...defaults, ...(base || {}) };
  if (patch && typeof patch === "object") {
    for (const k of Object.keys(defaults)) {
      if (patch[k] !== undefined) out[k] = Boolean(patch[k]);
    }
  }
  return out;
}

export async function getBusinessPaymentConfig(businessId, { includeSecrets = false } = {}) {
  const defaults = defaultBusinessPaymentConfig();
  if (!isValidUuid(businessId)) {
    return {
      config: includeSecrets ? defaults : maskBusinessPaymentConfig(defaults),
      version: 0,
      updatedAt: null,
      providers: PROVIDER_CATALOG,
    };
  }
  const rec = await getPlatformConfigRecord(businessConfigKey(businessId), defaults);
  const stored = rec.value || {};
  const merged = {
    processingMode:
      stored.processingMode === PROCESSING_MODES.INTEGRATED
        ? PROCESSING_MODES.INTEGRATED
        : PROCESSING_MODES.MANUAL,
    enabledMethods: mergeEnabledMethods(defaults.enabledMethods, stored.enabledMethods),
    qrExpirySeconds: Math.max(60, Math.min(1800, Number(stored.qrExpirySeconds || 300))),
    staticUpi: {
      ...defaults.staticUpi,
      ...(stored.staticUpi || {}),
    },
    merchant: decryptMerchantBlock({
      ...defaults.merchant,
      ...(stored.merchant || {}),
    }),
  };

  return {
    config: includeSecrets ? merged : maskBusinessPaymentConfig(merged),
    version: rec.version || 0,
    updatedAt: rec.updatedAt || null,
    providers: PROVIDER_CATALOG,
  };
}

export async function updateBusinessPaymentConfig(session, body) {
  const businessId = session?.business?.id;
  if (!isValidUuid(businessId)) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Active business context required." };
  }

  const current = await getBusinessPaymentConfig(businessId, { includeSecrets: true });
  const prev = current.config;

  const processingMode =
    String(body?.processingMode || prev.processingMode).toUpperCase() === PROCESSING_MODES.INTEGRATED
      ? PROCESSING_MODES.INTEGRATED
      : PROCESSING_MODES.MANUAL;

  const enabledMethods = mergeEnabledMethods(prev.enabledMethods, body?.enabledMethods);
  if (!Object.values(enabledMethods).some(Boolean)) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "At least one payment method must remain enabled.",
    };
  }

  const upiIn = body?.staticUpi || {};
  const nextUpiId = upiIn.upiId !== undefined ? cleanText(upiIn.upiId, 100) : prev.staticUpi.upiId;
  if (!isValidUpiId(nextUpiId)) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Enter a valid UPI ID (e.g., merchant@upi).",
    };
  }

  const merchantIn = body?.merchant || {};
  const provider = String(merchantIn.provider ?? prev.merchant.provider ?? MERCHANT_PROVIDERS.NONE).toUpperCase();
  if (!Object.values(MERCHANT_PROVIDERS).includes(provider)) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Unsupported merchant payment provider.",
    };
  }

  const environment =
    String(merchantIn.environment ?? prev.merchant.environment ?? MERCHANT_ENVIRONMENTS.TEST).toUpperCase() === "LIVE"
      ? MERCHANT_ENVIRONMENTS.LIVE
      : MERCHANT_ENVIRONMENTS.TEST;

  const nextKeySecret = merchantIn.clearKeySecret
    ? ""
    : typeof merchantIn.keySecret === "string" && merchantIn.keySecret.trim()
    ? merchantIn.keySecret.trim()
    : prev.merchant.keySecret;

  const nextWebhookSecret = merchantIn.clearWebhookSecret
    ? ""
    : typeof merchantIn.webhookSecret === "string" && merchantIn.webhookSecret.trim()
    ? merchantIn.webhookSecret.trim()
    : prev.merchant.webhookSecret;

  const nextMerchantId =
    merchantIn.merchantId !== undefined ? cleanText(merchantIn.merchantId, 120) : prev.merchant.merchantId;
  const nextKeyId =
    merchantIn.keyId !== undefined ? cleanText(merchantIn.keyId, 120) : prev.merchant.keyId;

  const qrExpirySeconds = Math.max(
    60,
    Math.min(1800, Number(body?.qrExpirySeconds ?? prev.qrExpirySeconds ?? 300))
  );

  const credentialsChanged =
    provider !== prev.merchant.provider ||
    environment !== prev.merchant.environment ||
    nextKeyId !== prev.merchant.keyId ||
    nextKeySecret !== prev.merchant.keySecret ||
    nextMerchantId !== prev.merchant.merchantId;

  const toSave = {
    processingMode,
    enabledMethods,
    qrExpirySeconds,
    staticUpi: {
      upiId: nextUpiId,
      payeeName:
        upiIn.payeeName !== undefined ? cleanText(upiIn.payeeName, 100) : prev.staticUpi.payeeName,
      qrImageUrl:
        upiIn.qrImageUrl !== undefined ? cleanText(upiIn.qrImageUrl, 500) : prev.staticUpi.qrImageUrl,
    },
    merchant: {
      provider,
      environment,
      merchantId: nextMerchantId,
      keyId: nextKeyId,
      keySecret: nextKeySecret ? encryptSecret(nextKeySecret) : "",
      webhookSecret: nextWebhookSecret ? encryptSecret(nextWebhookSecret) : "",
      connectionStatus:
        provider === MERCHANT_PROVIDERS.NONE
          ? "DISCONNECTED"
          : credentialsChanged
          ? "PENDING_VERIFICATION"
          : prev.merchant.connectionStatus,
      lastTestStatus: credentialsChanged ? null : prev.merchant.lastTestStatus,
      lastTestMessage: credentialsChanged ? null : prev.merchant.lastTestMessage,
      lastSyncedAt: prev.merchant.lastSyncedAt,
      isConnected:
        provider === MERCHANT_PROVIDERS.NONE
          ? false
          : credentialsChanged
          ? false
          : Boolean(prev.merchant.isConnected),
    },
  };

  await upsertPlatformConfigRecord({
    configKey: businessConfigKey(businessId),
    category: BIZ_CATEGORY,
    value: toSave,
    updatedByUserId: session.user?.id || null,
  });

  await recordPlatformAudit({
    actorUserId: session.user?.id || null,
    action: "BUSINESS_PAYMENT_CONFIG_UPDATED",
    targetType: "BUSINESS",
    targetId: businessId,
    businessName: session.business?.name || null,
    summary: `Updated retail payment configuration (Mode: ${processingMode}, Provider: ${provider}, Env: ${environment})`,
    metadata: {
      processingMode,
      provider,
      environment,
      enabledMethods,
      credentialsUpdated: credentialsChanged,
    },
  });

  return { ok: true, ...(await getBusinessPaymentConfig(businessId, { includeSecrets: false })) };
}

export async function disconnectBusinessMerchant(session) {
  const businessId = session?.business?.id;
  if (!isValidUuid(businessId)) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Active business context required." };
  }
  const current = await getBusinessPaymentConfig(businessId, { includeSecrets: true });
  const prev = current.config;
  const toSave = {
    ...prev,
    processingMode: PROCESSING_MODES.MANUAL,
    merchant: {
      provider: MERCHANT_PROVIDERS.NONE,
      environment: MERCHANT_ENVIRONMENTS.TEST,
      merchantId: "",
      keyId: "",
      keySecret: "",
      webhookSecret: "",
      connectionStatus: "DISCONNECTED",
      lastTestStatus: "DISCONNECTED",
      lastTestMessage: "Merchant account disconnected. Manual payment mode remains active.",
      lastSyncedAt: null,
      isConnected: false,
    },
  };

  await upsertPlatformConfigRecord({
    configKey: businessConfigKey(businessId),
    category: BIZ_CATEGORY,
    value: toSave,
    updatedByUserId: session.user?.id || null,
  });

  await recordPlatformAudit({
    actorUserId: session.user?.id || null,
    action: "BUSINESS_MERCHANT_DISCONNECTED",
    targetType: "BUSINESS",
    targetId: businessId,
    businessName: session.business?.name || null,
    summary: `Disconnected merchant provider (${prev.merchant.provider}) and switched to Manual Mode`,
  });

  return { ok: true, ...(await getBusinessPaymentConfig(businessId, { includeSecrets: false })) };
}

export async function testBusinessMerchantConnection(session, { branchId = null, fetchImpl = globalThis.fetch } = {}) {
  const businessId = session?.business?.id;
  if (!isValidUuid(businessId)) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Active business context required." };
  }

  const effective = await resolveEffectiveBranchPaymentConfig(businessId, branchId, {
    includeSecrets: true,
  });
  const adapter = createMerchantPaymentAdapter({
    provider: effective.merchant.provider,
    environment: effective.merchant.environment,
    credentials: effective.merchant,
    fetchImpl,
  });

  const testResult = await adapter.testConnection();
  const now = new Date().toISOString();

  // Persist last connection test status on business config when testing business default
  if (!branchId || effective.merchantSource === "BUSINESS") {
    const current = await getBusinessPaymentConfig(businessId, { includeSecrets: true });
    const prev = current.config;
    const toSave = {
      ...prev,
      merchant: {
        ...prev.merchant,
        keySecret: prev.merchant.keySecret ? encryptSecret(prev.merchant.keySecret) : "",
        webhookSecret: prev.merchant.webhookSecret ? encryptSecret(prev.merchant.webhookSecret) : "",
        connectionStatus: testResult.ok ? "VERIFIED" : testResult.status || "FAILED",
        lastTestStatus: testResult.status,
        lastTestMessage: testResult.message,
        lastSyncedAt: testResult.ok ? now : prev.merchant.lastSyncedAt,
        isConnected: Boolean(testResult.ok && prev.merchant.provider !== MERCHANT_PROVIDERS.NONE),
      },
    };
    await upsertPlatformConfigRecord({
      configKey: businessConfigKey(businessId),
      category: BIZ_CATEGORY,
      value: toSave,
      updatedByUserId: session.user?.id || null,
    });
  }

  await recordPlatformAudit({
    actorUserId: session.user?.id || null,
    action: "BUSINESS_MERCHANT_CONNECTION_TESTED",
    targetType: "BUSINESS",
    targetId: businessId,
    businessName: session.business?.name || null,
    result: testResult.ok ? "SUCCESS" : "FAILED",
    summary: `Merchant connection test (${effective.merchant.provider} / ${effective.merchant.environment}): ${testResult.status}`,
  });

  return {
    ok: true,
    testResult,
    testedAt: now,
    provider: effective.merchant.provider,
    environment: effective.merchant.environment,
  };
}

function normalizeCounters(rawCounters) {
  if (!Array.isArray(rawCounters)) return [];
  return rawCounters
    .slice(0, 50)
    .map((c) => ({
      id: cleanText(c?.id || crypto.randomUUID(), 64),
      name: cleanText(c?.name || "Counter", 60) || "Counter",
      code: cleanText(c?.code || "", 24).toUpperCase(),
      isActive: c?.isActive !== false,
    }))
    .filter((c) => c.name);
}

function normalizeTerminals(rawTerminals) {
  if (!Array.isArray(rawTerminals)) return [];
  return rawTerminals
    .slice(0, 50)
    .map((t) => ({
      id: cleanText(t?.id || crypto.randomUUID(), 64),
      terminalId: cleanText(t?.terminalId || "", 80),
      label: cleanText(t?.label || "Card Terminal", 80) || "Card Terminal",
      provider: Object.values(MERCHANT_PROVIDERS).includes(String(t?.provider || "").toUpperCase())
        ? String(t.provider).toUpperCase()
        : MERCHANT_PROVIDERS.NONE,
      counterId: cleanText(t?.counterId || "", 64) || null,
      status: ["CONNECTED", "DISCONNECTED", "UNVERIFIED", "SANDBOX"].includes(String(t?.status || "").toUpperCase())
        ? String(t.status).toUpperCase()
        : "UNVERIFIED",
      isActive: t?.isActive !== false,
      lastSeenAt: t?.lastSeenAt || null,
    }))
    .filter((t) => t.terminalId);
}

export async function getBranchPaymentConfig(businessId, branchId, { includeSecrets = false } = {}) {
  const defaults = defaultBranchPaymentConfig();
  if (!isValidUuid(businessId) || !isValidUuid(branchId)) {
    return {
      config: includeSecrets ? defaults : maskBranchPaymentConfig(defaults),
      version: 0,
      updatedAt: null,
    };
  }
  const rec = await getPlatformConfigRecord(branchConfigKey(businessId, branchId), defaults);
  const stored = rec.value || {};
  const merged = {
    inheritBusinessConfig: stored.inheritBusinessConfig !== false,
    processingMode: stored.processingMode || null,
    enabledMethods: stored.enabledMethods || null,
    staticUpi: {
      ...defaults.staticUpi,
      ...(stored.staticUpi || {}),
    },
    merchantOverride: decryptMerchantBlock({
      ...defaults.merchantOverride,
      ...(stored.merchantOverride || {}),
    }),
    counters: normalizeCounters(stored.counters),
    terminals: normalizeTerminals(stored.terminals),
  };
  return {
    config: includeSecrets ? merged : maskBranchPaymentConfig(merged),
    version: rec.version || 0,
    updatedAt: rec.updatedAt || null,
  };
}

export async function updateBranchPaymentConfig(session, branchId, body) {
  const businessId = session?.business?.id;
  if (!isValidUuid(businessId) || !isValidUuid(branchId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Valid businessId and branchId required." };
  }

  const current = await getBranchPaymentConfig(businessId, branchId, { includeSecrets: true });
  const prev = current.config;

  const inheritBusinessConfig =
    body?.inheritBusinessConfig !== undefined
      ? Boolean(body.inheritBusinessConfig)
      : prev.inheritBusinessConfig;

  const upiIn = body?.staticUpi || {};
  const nextUpiId = upiIn.upiId !== undefined ? cleanText(upiIn.upiId, 100) : prev.staticUpi.upiId;
  if (!isValidUpiId(nextUpiId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Enter a valid branch UPI ID." };
  }

  const mIn = body?.merchantOverride || {};
  const overrideEnabled = mIn.enabled !== undefined ? Boolean(mIn.enabled) : Boolean(prev.merchantOverride.enabled);
  const provider = String(mIn.provider ?? prev.merchantOverride.provider ?? MERCHANT_PROVIDERS.NONE).toUpperCase();
  if (!Object.values(MERCHANT_PROVIDERS).includes(provider)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Unsupported override provider." };
  }
  const environment =
    String(mIn.environment ?? prev.merchantOverride.environment ?? MERCHANT_ENVIRONMENTS.TEST).toUpperCase() === "LIVE"
      ? MERCHANT_ENVIRONMENTS.LIVE
      : MERCHANT_ENVIRONMENTS.TEST;

  const nextKeySecret = mIn.clearKeySecret
    ? ""
    : typeof mIn.keySecret === "string" && mIn.keySecret.trim()
    ? mIn.keySecret.trim()
    : prev.merchantOverride.keySecret;

  const nextWebhookSecret = mIn.clearWebhookSecret
    ? ""
    : typeof mIn.webhookSecret === "string" && mIn.webhookSecret.trim()
    ? mIn.webhookSecret.trim()
    : prev.merchantOverride.webhookSecret;

  const toSave = {
    inheritBusinessConfig,
    processingMode:
      body?.processingMode === PROCESSING_MODES.INTEGRATED || body?.processingMode === PROCESSING_MODES.MANUAL
        ? body.processingMode
        : prev.processingMode,
    enabledMethods:
      body?.enabledMethods && typeof body.enabledMethods === "object"
        ? mergeEnabledMethods(getDefaultEnabledMethods(), body.enabledMethods)
        : prev.enabledMethods,
    staticUpi: {
      upiId: nextUpiId,
      payeeName:
        upiIn.payeeName !== undefined ? cleanText(upiIn.payeeName, 100) : prev.staticUpi.payeeName,
      qrImageUrl:
        upiIn.qrImageUrl !== undefined ? cleanText(upiIn.qrImageUrl, 500) : prev.staticUpi.qrImageUrl,
    },
    merchantOverride: {
      enabled: overrideEnabled,
      provider,
      environment,
      merchantId: mIn.merchantId !== undefined ? cleanText(mIn.merchantId, 120) : prev.merchantOverride.merchantId,
      keyId: mIn.keyId !== undefined ? cleanText(mIn.keyId, 120) : prev.merchantOverride.keyId,
      keySecret: nextKeySecret ? encryptSecret(nextKeySecret) : "",
      webhookSecret: nextWebhookSecret ? encryptSecret(nextWebhookSecret) : "",
      connectionStatus: overrideEnabled && provider !== MERCHANT_PROVIDERS.NONE ? "PENDING_VERIFICATION" : "DISCONNECTED",
      lastSyncedAt: prev.merchantOverride.lastSyncedAt,
      isConnected: Boolean(prev.merchantOverride.isConnected),
    },
    counters: body?.counters !== undefined ? normalizeCounters(body.counters) : prev.counters,
    terminals: body?.terminals !== undefined ? normalizeTerminals(body.terminals) : prev.terminals,
  };

  await upsertPlatformConfigRecord({
    configKey: branchConfigKey(businessId, branchId),
    category: BIZ_CATEGORY,
    value: toSave,
    updatedByUserId: session.user?.id || null,
  });

  await recordPlatformAudit({
    actorUserId: session.user?.id || null,
    action: "BRANCH_PAYMENT_CONFIG_UPDATED",
    targetType: "BRANCH",
    targetId: branchId,
    businessName: session.business?.name || null,
    summary: `Updated branch payment configuration (inherit: ${inheritBusinessConfig}, counters: ${toSave.counters.length}, terminals: ${toSave.terminals.length})`,
  });

  return { ok: true, ...(await getBranchPaymentConfig(businessId, branchId, { includeSecrets: false })) };
}

/**
 * Resolves the effective payment configuration for a branch,
 * inheriting business-level defaults unless overridden.
 */
export async function resolveEffectiveBranchPaymentConfig(
  businessId,
  branchId = null,
  { includeSecrets = false } = {}
) {
  const biz = (await getBusinessPaymentConfig(businessId, { includeSecrets: true })).config;
  const br = branchId
    ? (await getBranchPaymentConfig(businessId, branchId, { includeSecrets: true })).config
    : null;

  const useBranchMerchant = Boolean(br && !br.inheritBusinessConfig && br.merchantOverride?.enabled);
  const merchant = useBranchMerchant ? br.merchantOverride : biz.merchant;
  const staticUpi =
    br && (br.staticUpi?.upiId || br.staticUpi?.qrImageUrl)
      ? {
          upiId: br.staticUpi.upiId || biz.staticUpi.upiId,
          payeeName: br.staticUpi.payeeName || biz.staticUpi.payeeName,
          qrImageUrl: br.staticUpi.qrImageUrl || biz.staticUpi.qrImageUrl,
        }
      : biz.staticUpi;

  const processingMode =
    br && !br.inheritBusinessConfig && br.processingMode ? br.processingMode : biz.processingMode;

  const enabledMethods =
    br && !br.inheritBusinessConfig && br.enabledMethods ? br.enabledMethods : biz.enabledMethods;

  const meta = getProviderMeta(merchant.provider);

  return {
    businessId,
    branchId: branchId || null,
    processingMode,
    enabledMethods,
    qrExpirySeconds: biz.qrExpirySeconds,
    staticUpi,
    staticUpiSource: br && (br.staticUpi?.upiId || br.staticUpi?.qrImageUrl) ? "BRANCH" : "BUSINESS",
    merchant: includeSecrets ? merchant : maskMerchantBlock(merchant),
    merchantSource: useBranchMerchant ? "BRANCH_OVERRIDE" : "BUSINESS",
    providerMeta: meta,
    capabilities: meta.capabilities,
    counters: br?.counters || [],
    terminals: br?.terminals || [],
  };
}
