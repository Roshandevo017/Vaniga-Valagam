import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import {
  getPlatformConfigRecord,
  recordPlatformErrorLog,
  recordPlatformSecurityEvent,
  sanitizeForLog,
  upsertPlatformConfigRecord,
} from "@/lib/admin/platformConfigStore";
import { isPlatformFeatureEnabledForBusiness } from "@/lib/admin/saasConfigService";
import { recordPlatformAudit } from "@/lib/admin/service";
import { isValidUuid } from "@/lib/branch/service";
import {
  getProviderMeta,
  MERCHANT_PROVIDERS,
  PROVIDER_CATALOG,
} from "@/lib/payments/merchant/constants";
import { listNormalizedWebhookEvents } from "@/lib/payments/merchant/normalizedStore";

export const MERCHANT_GOVERNANCE_CONFIG_KEY = "MERCHANT_PROVIDER_GOVERNANCE";

export const MERCHANT_FEATURE_KEYS = {
  INTEGRATED_PAYMENTS: "MERCHANT_INTEGRATED_PAYMENTS",
  DYNAMIC_UPI_QR: "DYNAMIC_UPI_QR",
  CARD_TERMINAL: "CARD_TERMINAL_INTEGRATION",
};

const GOVERNED_PROVIDERS = [
  MERCHANT_PROVIDERS.RAZORPAY,
  MERCHANT_PROVIDERS.PHONEPE,
  MERCHANT_PROVIDERS.PAYTM,
  MERCHANT_PROVIDERS.PINELABS,
  MERCHANT_PROVIDERS.MOCK_SANDBOX,
];

function defaultGovernanceState() {
  const isProd = process.env.NODE_ENV === "production";
  const providers = {};
  for (const id of GOVERNED_PROVIDERS) {
    providers[id] = {
      enabled: id === MERCHANT_PROVIDERS.MOCK_SANDBOX ? !isProd : true,
      maintenanceMode: false,
      maintenanceReason: "",
      updatedByUserId: null,
      updatedAt: null,
    };
  }
  return {
    providers,
    suspendedBusinesses: {},
  };
}

function normalizeGovernanceState(raw) {
  const defaults = defaultGovernanceState();
  const src = raw && typeof raw === "object" ? raw : {};
  const providers = {};
  for (const id of GOVERNED_PROVIDERS) {
    const p = src.providers?.[id] || {};
    providers[id] = {
      enabled:
        id === MERCHANT_PROVIDERS.MOCK_SANDBOX && process.env.NODE_ENV === "production"
          ? false
          : p.enabled !== undefined
          ? Boolean(p.enabled)
          : defaults.providers[id].enabled,
      maintenanceMode: Boolean(p.maintenanceMode),
      maintenanceReason: String(p.maintenanceReason || "").trim().slice(0, 300),
      updatedByUserId: p.updatedByUserId || null,
      updatedAt: p.updatedAt || null,
    };
  }
  const suspendedBusinesses = {};
  if (src.suspendedBusinesses && typeof src.suspendedBusinesses === "object") {
    for (const [bizId, entry] of Object.entries(src.suspendedBusinesses)) {
      if (isValidUuid(bizId) && entry && typeof entry === "object") {
        suspendedBusinesses[bizId] = {
          suspended: Boolean(entry.suspended),
          reason: String(entry.reason || "").trim().slice(0, 300),
          suspendedByUserId: entry.suspendedByUserId || null,
          suspendedAt: entry.suspendedAt || null,
          reactivatedByUserId: entry.reactivatedByUserId || null,
          reactivatedAt: entry.reactivatedAt || null,
        };
      }
    }
  }
  return { providers, suspendedBusinesses };
}

export async function getMerchantProviderGovernance() {
  const rec = await getPlatformConfigRecord(
    MERCHANT_GOVERNANCE_CONFIG_KEY,
    defaultGovernanceState()
  );
  return {
    governance: normalizeGovernanceState(rec.value),
    version: rec.version || 0,
    updatedAt: rec.updatedAt || null,
    recordId: rec.id || null,
  };
}

async function saveGovernanceWithConcurrency(nextState, expectedVersion, actorUserId) {
  const existing = await getPlatformConfigRecord(MERCHANT_GOVERNANCE_CONFIG_KEY, null);
  const valueJson = JSON.stringify(nextState);
  const now = new Date().toISOString();

  if (existing.exists && existing.id) {
    const checkVersion = expectedVersion !== undefined ? expectedVersion : existing.version || 1;
    const nextVersion = Number(checkVersion) + 1;
    const res = await executeAdminGraphql(
      `mutation UpdateMerchantGovAtomic(
        $id: UUID!
        $expectedVersion: Int!
        $valueJson: String!
        $nextVersion: Int!
        $updatedByUserId: UUID
        $updatedAt: Timestamp!
      ) {
        platformConfig_updateMany(
          where: { id: { eq: $id }, version: { eq: $expectedVersion } }
          data: {
            valueJson: $valueJson
            version: $nextVersion
            updatedByUserId: $updatedByUserId
            updatedAt: $updatedAt
          }
        )
      }`,
      {
        id: existing.id,
        expectedVersion: Number(checkVersion),
        valueJson,
        nextVersion,
        updatedByUserId: actorUserId || null,
        updatedAt: now,
      }
    );
    if (Number(res?.platformConfig_updateMany ?? 0) !== 1) {
      return { ok: false, status: 409, code: "CONFLICT", message: "Governance configuration was modified concurrently. Refresh and retry." };
    }
    return { ok: true, version: nextVersion, updatedAt: now };
  }

  await upsertPlatformConfigRecord({
    configKey: MERCHANT_GOVERNANCE_CONFIG_KEY,
    category: "SAAS_CONFIG",
    value: nextState,
    updatedByUserId: actorUserId || null,
  });
  return { ok: true, version: 1, updatedAt: now };
}

export async function updateGlobalProviderGovernance(session, body) {
  const providerId = String(body?.providerId || body?.provider || "").trim().toUpperCase();
  if (!GOVERNED_PROVIDERS.includes(providerId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid payment provider ID." };
  }
  if (providerId === MERCHANT_PROVIDERS.MOCK_SANDBOX && process.env.NODE_ENV === "production" && body?.enabled === true) {
    return {
      ok: false,
      status: 403,
      code: "DEV_ONLY_PROVIDER",
      message: "Development mock payment provider cannot be enabled in production.",
    };
  }

  const { governance, version } = await getMerchantProviderGovernance();
  const prev = governance.providers[providerId];
  const nextEnabled = body?.enabled !== undefined ? Boolean(body.enabled) : prev.enabled;
  const nextMaint = body?.maintenanceMode !== undefined ? Boolean(body.maintenanceMode) : prev.maintenanceMode;
  const nextReason =
    body?.maintenanceReason !== undefined
      ? String(body.maintenanceReason || "").trim().slice(0, 300)
      : prev.maintenanceReason;

  if (nextMaint && !nextReason) {
    return {
      ok: false,
      status: 422,
      code: "REASON_REQUIRED",
      message: "A reason is required when enabling maintenance mode.",
    };
  }

  const now = new Date().toISOString();
  const nextGovernance = {
    ...governance,
    providers: {
      ...governance.providers,
      [providerId]: {
        enabled: nextEnabled,
        maintenanceMode: nextMaint,
        maintenanceReason: nextMaint ? nextReason : "",
        updatedByUserId: session.user?.id || null,
        updatedAt: now,
      },
    },
  };

  const saved = await saveGovernanceWithConcurrency(nextGovernance, version, session.user?.id || null);
  if (!saved.ok) return saved;

  await recordPlatformAudit({
    actorUserId: session.user?.id || null,
    action: "MERCHANT_PROVIDER_GOVERNANCE_UPDATED",
    targetType: "MERCHANT_PROVIDER",
    summary: `Updated ${providerId} governance (enabled: ${nextEnabled}, maintenance: ${nextMaint})`,
    reason: nextReason || (body?.reason ? String(body.reason).slice(0, 255) : null),
    metadata: {
      providerId,
      previous: { enabled: prev.enabled, maintenanceMode: prev.maintenanceMode },
      updated: { enabled: nextEnabled, maintenanceMode: nextMaint, maintenanceReason: nextReason },
    },
  });

  return { ok: true, ...(await getProviderGovernanceCatalog()) };
}

export async function updateBusinessIntegrationSuspension(session, businessId, body) {
  if (!isValidUuid(businessId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid business ID." };
  }
  const action = String(body?.action || "").trim().toUpperCase();
  if (!["SUSPEND", "REACTIVATE"].includes(action)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Action must be SUSPEND or REACTIVATE." };
  }
  const reason = String(body?.reason || "").trim().slice(0, 300);
  if (!reason || reason.length < 5) {
    return {
      ok: false,
      status: 422,
      code: "REASON_REQUIRED",
      message: "Provide a clear administrative reason (at least 5 characters).",
    };
  }

  const bizCheck = await executeAdminGraphql(
    `query CheckBizForGov($id: UUID!) { business(id: $id) { id name status } }`,
    { id: businessId }
  );
  const biz = bizCheck?.business;
  if (!biz) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Business not found." };
  }

  const { governance, version } = await getMerchantProviderGovernance();
  const prev = governance.suspendedBusinesses[businessId] || { suspended: false, reason: "" };
  const now = new Date().toISOString();
  const isSuspend = action === "SUSPEND";

  const nextEntry = {
    ...prev,
    suspended: isSuspend,
    reason,
    ...(isSuspend
      ? { suspendedByUserId: session.user?.id || null, suspendedAt: now }
      : { reactivatedByUserId: session.user?.id || null, reactivatedAt: now }),
  };

  const nextGovernance = {
    ...governance,
    suspendedBusinesses: {
      ...governance.suspendedBusinesses,
      [businessId]: nextEntry,
    },
  };

  const saved = await saveGovernanceWithConcurrency(nextGovernance, version, session.user?.id || null);
  if (!saved.ok) return saved;

  await recordPlatformAudit({
    actorUserId: session.user?.id || null,
    action: isSuspend ? "MERCHANT_INTEGRATION_SUSPENDED" : "MERCHANT_INTEGRATION_REACTIVATED",
    targetType: "BUSINESS",
    targetId: businessId,
    businessName: biz.name,
    reason,
    summary: `${isSuspend ? "Suspended" : "Reactivated"} integrated merchant payments for ${biz.name} (manual modes & credentials preserved)`,
    metadata: {
      previous: { suspended: prev.suspended },
      updated: { suspended: isSuspend, reason },
    },
  });

  if (isSuspend) {
    await recordPlatformSecurityEvent({
      eventType: "MERCHANT_INTEGRATION_SUSPENDED",
      severity: "HIGH",
      userId: session.user?.id || null,
      businessId,
      summary: `Integrated merchant payments suspended for ${biz.name}: ${reason}`,
      metadata: { action, businessId },
    });
  }

  return { ok: true, businessId, businessName: biz.name, suspension: nextEntry };
}

async function resolveLatestPlanCodeForBusiness(businessId) {
  try {
    const data = await executeAdminGraphql(
      `query GetBizPlanForPayGov($businessId: UUID!) {
        businessSubscriptions(where: { businessId: { eq: $businessId } }) {
          planCode
          status
          createdAt
        }
      }`,
      { businessId }
    );
    const subs = (data?.businessSubscriptions || []).sort((a, b) =>
      String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
    );
    const active = subs.find((s) => s.status === "ACTIVE" || s.status === "TRIAL") || subs[0];
    return active?.planCode || "FREE";
  } catch {
    return "FREE";
  }
}

/**
 * Authoritative 6-gate server-side policy evaluator for NEW integrated merchant payment requests.
 * NEVER blocks manual payment methods, in-flight status verification, or valid webhooks.
 */
export async function evaluateMerchantIntegrationAccess({
  businessId,
  branchId = null,
  provider = MERCHANT_PROVIDERS.NONE,
  processingMode = "MANUAL",
  hasValidMerchantConfig = false,
  branchConfigValid = true,
  featureKey = MERCHANT_FEATURE_KEYS.INTEGRATED_PAYMENTS,
  planCode = null,
}) {
  const normProvider = String(provider || "NONE").trim().toUpperCase();
  const { governance } = await getMerchantProviderGovernance();
  const provGov = governance.providers[normProvider] || { enabled: false, maintenanceMode: false, maintenanceReason: "" };
  const suspension = governance.suspendedBusinesses[businessId] || { suspended: false, reason: "" };
  const effectivePlan = planCode || (isValidUuid(businessId) ? await resolveLatestPlanCodeForBusiness(businessId) : "FREE");

  const gates = {
    providerGloballyEnabled:
      normProvider !== MERCHANT_PROVIDERS.NONE &&
      Boolean(provGov.enabled) &&
      !provGov.maintenanceMode &&
      !(normProvider === MERCHANT_PROVIDERS.MOCK_SANDBOX && process.env.NODE_ENV === "production"),
    planEntitled: isValidUuid(businessId)
      ? await isPlatformFeatureEnabledForBusiness(businessId, effectivePlan, featureKey)
      : false,
    businessIntegratedEnabled:
      String(processingMode || "").toUpperCase() === "INTEGRATED" &&
      normProvider !== MERCHANT_PROVIDERS.NONE,
    merchantConfigValid: Boolean(hasValidMerchantConfig),
    notSuspended: !suspension.suspended,
    branchConfigValid: Boolean(branchConfigValid),
  };

  let code = null;
  let message = null;

  if (!gates.notSuspended) {
    code = "INTEGRATION_SUSPENDED";
    message = `Integrated merchant payments are suspended by platform administration${suspension.reason ? `: ${suspension.reason}` : "."} Manual payment methods remain available.`;
  } else if (normProvider === MERCHANT_PROVIDERS.MOCK_SANDBOX && process.env.NODE_ENV === "production") {
    code = "DEV_ONLY_PROVIDER";
    message = "Development mock provider is unavailable in production.";
  } else if (provGov.maintenanceMode) {
    code = "PROVIDER_MAINTENANCE";
    message = `${normProvider} is currently in maintenance mode${provGov.maintenanceReason ? `: ${provGov.maintenanceReason}` : "."} Use Manual Mode fallback.`;
  } else if (!gates.providerGloballyEnabled) {
    code = "PROVIDER_GLOBALLY_DISABLED";
    message = `${normProvider} is currently disabled at the platform level. Use Manual Mode fallback.`;
  } else if (!gates.planEntitled) {
    code = "PLAN_NOT_ENTITLED";
    message = `Your current subscription plan (${effectivePlan}) does not include ${featureKey}. Manual payment methods remain available.`;
  } else if (!gates.businessIntegratedEnabled) {
    code = "INTEGRATED_MODE_DISABLED";
    message = "Integrated merchant payment mode is not enabled for this business.";
  } else if (!gates.merchantConfigValid) {
    code = "MERCHANT_CONFIG_INVALID";
    message = "Merchant payment credentials are missing or invalid for the selected environment.";
  } else if (!gates.branchConfigValid) {
    code = "BRANCH_CONFIG_INVALID";
    message = "Branch-level merchant payment configuration is invalid.";
  }

  return {
    allowed: Object.values(gates).every(Boolean),
    gates,
    code,
    message,
    planCode: effectivePlan,
    provider: normProvider,
    branchId,
    manualFallbackAvailable: true,
    suspensionReason: suspension.suspended ? suspension.reason : null,
  };
}

/**
 * Strips all encrypted or plaintext secrets before returning ANY business merchant config to Super Admin.
 */
function stripSecretsFromBusinessCfg(rawCfg) {
  const cfg = rawCfg && typeof rawCfg === "object" ? rawCfg : {};
  const m = cfg.merchant && typeof cfg.merchant === "object" ? cfg.merchant : {};
  const upi = cfg.staticUpi && typeof cfg.staticUpi === "object" ? cfg.staticUpi : {};
  return {
    processingMode: cfg.processingMode === "INTEGRATED" ? "INTEGRATED" : "MANUAL",
    enabledMethods: cfg.enabledMethods || {},
    qrExpirySeconds: Number(cfg.qrExpirySeconds || 300),
    staticUpiConfigured: Boolean(upi.upiId || upi.qrImageUrl),
    merchant: {
      provider: String(m.provider || "NONE").toUpperCase(),
      environment: String(m.environment || "TEST").toUpperCase(),
      hasMerchantId: Boolean(m.merchantId),
      hasKeyId: Boolean(m.keyId),
      hasKeySecret: Boolean(m.keySecret),
      hasWebhookSecret: Boolean(m.webhookSecret),
      connectionStatus: m.connectionStatus || "DISCONNECTED",
      lastTestStatus: m.lastTestStatus || null,
      lastTestMessage: m.lastTestMessage ? String(sanitizeForLog(m.lastTestMessage)).slice(0, 200) : null,
      lastSyncedAt: m.lastSyncedAt || null,
      isConnected: Boolean(m.isConnected),
    },
  };
}

function stripSecretsFromBranchCfg(rawCfg) {
  const cfg = rawCfg && typeof rawCfg === "object" ? rawCfg : {};
  const override = cfg.merchantOverride && typeof cfg.merchantOverride === "object" ? cfg.merchantOverride : {};
  const upi = cfg.staticUpi && typeof cfg.staticUpi === "object" ? cfg.staticUpi : {};
  const counters = Array.isArray(cfg.counters) ? cfg.counters : [];
  const terminals = Array.isArray(cfg.terminals) ? cfg.terminals : [];
  return {
    inheritBusinessConfig: cfg.inheritBusinessConfig !== false,
    processingMode: cfg.processingMode || null,
    staticUpiConfigured: Boolean(upi.upiId || upi.qrImageUrl),
    hasMerchantOverride: Boolean(override.enabled && override.provider && override.provider !== "NONE"),
    overrideProvider: override.enabled ? String(override.provider || "NONE").toUpperCase() : null,
    overrideEnvironment: override.enabled ? String(override.environment || "TEST").toUpperCase() : null,
    overrideConnectionStatus: override.enabled ? override.connectionStatus || "DISCONNECTED" : null,
    counterCount: counters.length,
    activeCounterCount: counters.filter((c) => c?.isActive !== false).length,
    terminalCount: terminals.length,
    terminals: terminals.map((t) => ({
      id: t.id || null,
      terminalId: t.terminalId || null,
      label: t.label || null,
      provider: t.provider || "NONE",
      counterId: t.counterId || null,
      status: t.status || "UNVERIFIED",
      isActive: t.isActive !== false,
      lastSeenAt: t.lastSeenAt || null,
    })),
  };
}

export async function getProviderGovernanceCatalog() {
  const [{ governance, version, updatedAt }, bizConfigs] = await Promise.all([
    getMerchantProviderGovernance(),
    executeAdminGraphql(
      `query ListBizPayConfigsForCatalog {
        platformConfigs(where: { category: { eq: "BIZ_PAYMENT_CFG" } }, limit: 2000) {
          configKey
          valueJson
        }
      }`,
      {}
    ).catch(() => ({ platformConfigs: [] })),
  ]);

  const usageCounts = {};
  const connectedCounts = {};
  for (const row of bizConfigs?.platformConfigs || []) {
    if (!String(row.configKey || "").startsWith("BIZ_POS_PAYMENT_CFG:")) continue;
    try {
      const safe = stripSecretsFromBusinessCfg(JSON.parse(row.valueJson || "{}"));
      const prov = safe.merchant.provider;
      usageCounts[prov] = (usageCounts[prov] || 0) + 1;
      if (safe.merchant.isConnected) connectedCounts[prov] = (connectedCounts[prov] || 0) + 1;
    } catch {
      // skip malformed
    }
  }

  const providers = PROVIDER_CATALOG.filter((p) => p.id !== MERCHANT_PROVIDERS.NONE).map((meta) => {
    const gov = governance.providers[meta.id] || {
      enabled: false,
      maintenanceMode: false,
      maintenanceReason: "",
      updatedAt: null,
    };
    return {
      id: meta.id,
      name: meta.name,
      implementationStatus: meta.status,
      environmentSupport: meta.environmentSupport,
      capabilities: meta.capabilities,
      onboardingSummary: meta.onboardingSummary,
      docsUrl: meta.docsUrl,
      enabled: gov.enabled,
      maintenanceMode: gov.maintenanceMode,
      maintenanceReason: gov.maintenanceReason,
      updatedAt: gov.updatedAt,
      updatedByUserId: gov.updatedByUserId || null,
      businessCount: usageCounts[meta.id] || 0,
      verifiedCount: connectedCounts[meta.id] || 0,
    };
  });

  return { providers, version, updatedAt };
}

export async function listAllBusinessMerchantMonitoring({
  search = "",
  provider = "ALL",
  mode = "ALL",
  status = "ALL",
  suspended = "ALL",
  page = 1,
  pageSize = 20,
} = {}) {
  const [{ governance }, data] = await Promise.all([
    getMerchantProviderGovernance(),
    executeAdminGraphql(
      `query ListBizMerchantMonitoring {
        businesses(limit: 500, orderBy: [{ createdAt: DESC }]) {
          id name slug email status isActive createdAt
        }
        branches(limit: 1000) { id businessId name code isActive }
        businessSubscriptions(limit: 1000, orderBy: [{ createdAt: DESC }]) {
          businessId planCode status createdAt
        }
        platformConfigs(where: { category: { eq: "BIZ_PAYMENT_CFG" } }, limit: 2000) {
          configKey valueJson updatedAt
        }
      }`,
      {}
    ),
  ]);

  const bizCfgMap = new Map();
  const branchOverridesByBiz = new Map();

  for (const row of data?.platformConfigs || []) {
    const key = String(row.configKey || "");
    if (key.startsWith("BIZ_POS_PAYMENT_CFG:")) {
      const bizId = key.replace("BIZ_POS_PAYMENT_CFG:", "");
      try {
        bizCfgMap.set(bizId, {
          ...stripSecretsFromBusinessCfg(JSON.parse(row.valueJson || "{}")),
          updatedAt: row.updatedAt || null,
        });
      } catch {
        // skip
      }
    } else if (key.startsWith("BR_POS_PAY_CFG:")) {
      const parts = key.split(":");
      const branchId = parts[2];
      if (!branchId) continue;
      try {
        const parsed = stripSecretsFromBranchCfg(JSON.parse(row.valueJson || "{}"));
        branchOverridesByBiz.set(branchId, parsed);
      } catch {
        // skip
      }
    }
  }

  const branchByBiz = new Map();
  for (const br of data?.branches || []) {
    if (!branchByBiz.has(br.businessId)) branchByBiz.set(br.businessId, []);
    const brCfg = branchOverridesByBiz.get(br.id) || null;
    branchByBiz.get(br.businessId).push({
      id: br.id,
      name: br.name,
      code: br.code,
      isActive: br.isActive,
      hasOverride: Boolean(brCfg?.hasMerchantOverride),
      terminalCount: brCfg?.terminalCount || 0,
      staticUpiConfigured: Boolean(brCfg?.staticUpiConfigured),
    });
  }

  const planByBiz = new Map();
  for (const sub of data?.businessSubscriptions || []) {
    const cur = planByBiz.get(sub.businessId);
    if (!cur || (sub.status === "ACTIVE" && cur.status !== "ACTIVE")) {
      planByBiz.set(sub.businessId, sub);
    }
  }

  const q = String(search || "").trim().toLowerCase();
  let rows = (data?.businesses || [])
    .filter((b) => b.status !== "ARCHIVED")
    .map((b) => {
      const cfg = bizCfgMap.get(b.id) || stripSecretsFromBusinessCfg({});
      const susp = governance.suspendedBusinesses[b.id] || { suspended: false, reason: "" };
      const brList = branchByBiz.get(b.id) || [];
      const plan = planByBiz.get(b.id)?.planCode || "FREE";
      return {
        businessId: b.id,
        businessName: b.name,
        slug: b.slug,
        businessStatus: b.status,
        planCode: plan,
        processingMode: cfg.processingMode,
        provider: cfg.merchant.provider,
        environment: cfg.merchant.environment,
        connectionStatus: cfg.merchant.connectionStatus,
        isConnected: cfg.merchant.isConnected,
        hasKeySecret: cfg.merchant.hasKeySecret,
        hasWebhookSecret: cfg.merchant.hasWebhookSecret,
        staticUpiConfigured: cfg.staticUpiConfigured,
        lastTestStatus: cfg.merchant.lastTestStatus,
        lastSyncedAt: cfg.merchant.lastSyncedAt,
        suspended: Boolean(susp.suspended),
        suspensionReason: susp.suspended ? susp.reason : null,
        suspendedAt: susp.suspended ? susp.suspendedAt : null,
        branchCount: brList.length,
        branchOverrideCount: brList.filter((x) => x.hasOverride).length,
        terminalCount: brList.reduce((s, x) => s + Number(x.terminalCount || 0), 0),
        updatedAt: cfg.updatedAt || null,
      };
    });

  if (q) {
    rows = rows.filter(
      (r) =>
        r.businessName.toLowerCase().includes(q) ||
        r.businessId.toLowerCase().includes(q) ||
        r.provider.toLowerCase().includes(q)
    );
  }
  if (provider && provider !== "ALL") rows = rows.filter((r) => r.provider === provider.toUpperCase());
  if (mode && mode !== "ALL") rows = rows.filter((r) => r.processingMode === mode.toUpperCase());
  if (status && status !== "ALL") rows = rows.filter((r) => r.connectionStatus === status.toUpperCase());
  if (suspended === "SUSPENDED") rows = rows.filter((r) => r.suspended);
  if (suspended === "ACTIVE") rows = rows.filter((r) => !r.suspended);

  const total = rows.length;
  const safePageSize = Math.max(1, Math.min(100, Number(pageSize || 20)));
  const totalPages = Math.max(1, Math.ceil(total / safePageSize));
  const safePage = Math.max(1, Math.min(totalPages, Number(page || 1)));
  const start = (safePage - 1) * safePageSize;

  return {
    businesses: rows.slice(start, start + safePageSize),
    allRowsSummary: {
      totalBusinesses: rows.length,
      integratedBusinesses: rows.filter((b) => b.processingMode === "INTEGRATED").length,
      manualOnlyBusinesses: rows.filter((b) => b.processingMode === "MANUAL").length,
      configuredIntegrations: rows.filter((b) => b.provider !== "NONE").length,
      verifiedConnections: rows.filter((b) => b.isConnected).length,
      unverifiedIntegrations: rows.filter((b) => b.provider !== "NONE" && !b.isConnected).length,
      suspendedIntegrations: rows.filter((b) => b.suspended).length,
    },
    pagination: { page: safePage, pageSize: safePageSize, total, totalPages },
  };
}

export async function getBusinessMerchantMonitoringDetail(businessId) {
  if (!isValidUuid(businessId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid business ID." };
  }
  const [{ governance }, data] = await Promise.all([
    getMerchantProviderGovernance(),
    executeAdminGraphql(
      `query GetBizMerchantDetail($businessId: UUID!) {
        business(id: $businessId) { id name slug email status isActive createdAt }
        branches(where: { businessId: { eq: $businessId } }) { id name code city isActive }
        businessSubscriptions(where: { businessId: { eq: $businessId } }, orderBy: [{ createdAt: DESC }], limit: 5) {
          planCode status billingCycle
        }
        platformConfigs(where: { category: { eq: "BIZ_PAYMENT_CFG" } }, limit: 2000) {
          configKey valueJson updatedAt
        }
      }`,
      { businessId }
    ),
  ]);

  const biz = data?.business;
  if (!biz) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Business not found." };
  }

  let bizCfg = stripSecretsFromBusinessCfg({});
  const branchCfgs = new Map();
  for (const row of data?.platformConfigs || []) {
    const key = String(row.configKey || "");
    if (key === `BIZ_POS_PAYMENT_CFG:${businessId}`) {
      try {
        bizCfg = stripSecretsFromBusinessCfg(JSON.parse(row.valueJson || "{}"));
      } catch {
        // skip
      }
    } else if (key.startsWith(`BR_POS_PAY_CFG:${businessId.slice(0, 8)}:`)) {
      const brId = key.split(":")[2];
      try {
        branchCfgs.set(brId, stripSecretsFromBranchCfg(JSON.parse(row.valueJson || "{}")));
      } catch {
        // skip
      }
    }
  }

  const sub =
    (data?.businessSubscriptions || []).find((s) => s.status === "ACTIVE" || s.status === "TRIAL") ||
    (data?.businessSubscriptions || [])[0] ||
    null;
  const planCode = sub?.planCode || "FREE";
  const suspension = governance.suspendedBusinesses[businessId] || { suspended: false, reason: "" };
  const branches = (data?.branches || []).map((br) => {
    const cfg = branchCfgs.get(br.id) || stripSecretsFromBranchCfg({});
    return {
      branchId: br.id,
      name: br.name,
      code: br.code,
      city: br.city,
      isActive: br.isActive,
      ...cfg,
      effectiveProvider: cfg.hasMerchantOverride ? cfg.overrideProvider : bizCfg.merchant.provider,
    };
  });

  const policyEvaluation = await evaluateMerchantIntegrationAccess({
    businessId,
    provider: bizCfg.merchant.provider,
    processingMode: bizCfg.processingMode,
    hasValidMerchantConfig: Boolean(bizCfg.merchant.hasKeySecret || bizCfg.merchant.provider === MERCHANT_PROVIDERS.MOCK_SANDBOX),
    planCode,
  });

  return {
    ok: true,
    detail: {
      businessId: biz.id,
      businessName: biz.name,
      slug: biz.slug,
      businessStatus: biz.status,
      planCode,
      config: bizCfg,
      suspension,
      branches,
      policyEvaluation,
    },
  };
}

export async function listBranchMerchantMonitoring({ search = "", businessId = "", page = 1, pageSize = 25 } = {}) {
  const [{ governance }, data] = await Promise.all([
    getMerchantProviderGovernance(),
    executeAdminGraphql(
      `query ListBranchMerchantMonitoring {
        businesses(limit: 500) { id name status }
        branches(limit: 1000) { id businessId name code city isActive }
        platformConfigs(where: { category: { eq: "BIZ_PAYMENT_CFG" } }, limit: 2000) {
          configKey valueJson
        }
      }`,
      {}
    ),
  ]);

  const bizMap = new Map((data?.businesses || []).map((b) => [b.id, b]));
  const bizCfgMap = new Map();
  const branchCfgMap = new Map();

  for (const row of data?.platformConfigs || []) {
    const key = String(row.configKey || "");
    if (key.startsWith("BIZ_POS_PAYMENT_CFG:")) {
      const id = key.replace("BIZ_POS_PAYMENT_CFG:", "");
      try {
        bizCfgMap.set(id, stripSecretsFromBusinessCfg(JSON.parse(row.valueJson || "{}")));
      } catch {
        // skip
      }
    } else if (key.startsWith("BR_POS_PAY_CFG:")) {
      const brId = key.split(":")[2];
      try {
        branchCfgMap.set(brId, stripSecretsFromBranchCfg(JSON.parse(row.valueJson || "{}")));
      } catch {
        // skip
      }
    }
  }

  const q = String(search || "").trim().toLowerCase();
  let rows = (data?.branches || []).map((br) => {
    const biz = bizMap.get(br.businessId);
    const bCfg = bizCfgMap.get(br.businessId) || stripSecretsFromBusinessCfg({});
    const brCfg = branchCfgMap.get(br.id) || stripSecretsFromBranchCfg({});
    const susp = governance.suspendedBusinesses[br.businessId] || { suspended: false };
    const effectiveProvider = brCfg.hasMerchantOverride ? brCfg.overrideProvider : bCfg.merchant.provider;
    const provGov = governance.providers[effectiveProvider] || { enabled: false, maintenanceMode: false };
    return {
      branchId: br.id,
      branchName: br.name,
      branchCode: br.code,
      city: br.city,
      businessId: br.businessId,
      businessName: biz?.name || "Unknown",
      inheritBusinessConfig: brCfg.inheritBusinessConfig,
      hasMerchantOverride: brCfg.hasMerchantOverride,
      effectiveProvider,
      effectiveMode: brCfg.processingMode || bCfg.processingMode,
      staticUpiConfigured: Boolean(brCfg.staticUpiConfigured || bCfg.staticUpiConfigured),
      counterCount: brCfg.counterCount,
      terminalCount: brCfg.terminalCount,
      terminals: brCfg.terminals,
      restricted: Boolean(susp.suspended || (effectiveProvider !== "NONE" && (!provGov.enabled || provGov.maintenanceMode))),
      restrictionReason: susp.suspended
        ? "BUSINESS_SUSPENDED"
        : provGov.maintenanceMode
        ? "PROVIDER_MAINTENANCE"
        : effectiveProvider !== "NONE" && !provGov.enabled
        ? "PROVIDER_DISABLED"
        : null,
    };
  });

  if (businessId && isValidUuid(businessId)) rows = rows.filter((r) => r.businessId === businessId);
  if (q) {
    rows = rows.filter(
      (r) =>
        r.branchName.toLowerCase().includes(q) ||
        r.businessName.toLowerCase().includes(q) ||
        r.branchCode.toLowerCase().includes(q) ||
        r.effectiveProvider.toLowerCase().includes(q)
    );
  }

  const total = rows.length;
  const safePageSize = Math.max(1, Math.min(100, Number(pageSize || 25)));
  const totalPages = Math.max(1, Math.ceil(total / safePageSize));
  const safePage = Math.max(1, Math.min(totalPages, Number(page || 1)));
  const start = (safePage - 1) * safePageSize;

  return {
    branches: rows.slice(start, start + safePageSize),
    pagination: { page: safePage, pageSize: safePageSize, total, totalPages },
  };
}

export async function getMerchantPaymentOverview() {
  const [{ allRowsSummary }, catalog, health] = await Promise.all([
    listAllBusinessMerchantMonitoring({ page: 1, pageSize: 1 }),
    getProviderGovernanceCatalog(),
    getMerchantWebhookAndApiHealth({ limit: 100 }),
  ]);

  return {
    totals: {
      ...allRowsSummary,
      availableProviders: catalog.providers.filter((p) => p.enabled && !p.maintenanceMode).length,
      recentWebhookFailures: health.summary.webhookFailedCount,
      securityEventCount: health.summary.securityEventCount,
    },
    providers: catalog.providers,
    recentSecurityEvents: health.securityEvents.slice(0, 8),
  };
}

export async function getMerchantWebhookAndApiHealth({ fromDate = "", toDate = "", provider = "ALL", limit = 100 } = {}) {
  const fromMs = fromDate ? new Date(`${fromDate}T00:00:00.000Z`).getTime() : null;
  const toMs = toDate ? new Date(`${toDate}T23:59:59.999Z`).getTime() : null;

  const [metricsData, errorData, secData, webhookCfgData, normWebhooks] = await Promise.all([
    executeAdminGraphql(
      `query MerchantApiMetrics($limit: Int!) {
        platformApiMetrics(orderBy: [{ createdAt: DESC }], limit: $limit) {
          id method endpoint statusCode durationMs isError createdAt
        }
      }`,
      { limit: Math.min(300, Number(limit || 100) * 2) }
    ).catch(() => ({ platformApiMetrics: [] })),
    executeAdminGraphql(
      `query MerchantErrorLogs {
        platformErrorLogs(orderBy: [{ createdAt: DESC }], limit: 100) {
          id source module errorType severity message path statusCode createdAt
        }
      }`,
      {}
    ).catch(() => ({ platformErrorLogs: [] })),
    executeAdminGraphql(
      `query MerchantSecEvents {
        platformSecurityEvents(orderBy: [{ createdAt: DESC }], limit: 100) {
          id eventType severity status businessId summary metadataJson createdAt
        }
      }`,
      {}
    ).catch(() => ({ platformSecurityEvents: [] })),
    executeAdminGraphql(
      `query MerchantWebhookRecords {
        platformConfigs(where: { category: { eq: "WEBHOOK_IDEMPOTENCY" } }, limit: 200) {
          configKey valueJson updatedAt
        }
      }`,
      {}
    ).catch(() => ({ platformConfigs: [] })),
    listNormalizedWebhookEvents({ limit, provider, fromDate, toDate }).catch(() => []),
  ]);

  const inRange = (iso) => {
    if (!fromMs && !toMs) return true;
    const ms = new Date(iso || 0).getTime();
    if (Number.isNaN(ms)) return false;
    if (fromMs && ms < fromMs) return false;
    if (toMs && ms > toMs) return false;
    return true;
  };

  const apiMetrics = (metricsData?.platformApiMetrics || []).filter(
    (m) =>
      inRange(m.createdAt) &&
      (String(m.endpoint || "").includes("/pos/payments") ||
        String(m.endpoint || "").includes("/merchant-payments") ||
        String(m.endpoint || "").includes("/business/payment-config"))
  );

  const errorLogs = (errorData?.platformErrorLogs || []).filter(
    (e) =>
      inRange(e.createdAt) &&
      (String(e.module || "").includes("MERCHANT") ||
        String(e.module || "").includes("PAYMENT") ||
        String(e.path || "").includes("/pos/payments"))
  );

  const securityEvents = (secData?.platformSecurityEvents || []).filter(
    (e) =>
      inRange(e.createdAt) &&
      (String(e.eventType || "").includes("WEBHOOK") ||
        String(e.eventType || "").includes("MERCHANT") ||
        String(e.eventType || "").includes("PAYMENT"))
  );

  let webhookEvents = [];
  const seenEventKeys = new Set();
  for (const nw of normWebhooks || []) {
    const key = `POS_WH:${nw.businessId}:${nw.provider}:${nw.providerEventId}`;
    seenEventKeys.add(key);
    webhookEvents.push({
      eventKey: key,
      eventName: nw.eventType || "",
      provider: nw.provider || "UNKNOWN",
      status: nw.status || "UNKNOWN",
      outcome: nw.errorCode || nw.status,
      error: nw.errorMessage || nw.errorCode || null,
      latencyMs: nw.latencyMs ?? null,
      timestamp: nw.processedAt || nw.receivedAt,
      source: "NORMALIZED",
    });
  }
  for (const row of webhookCfgData?.platformConfigs || []) {
    try {
      const val = JSON.parse(row.valueJson || "{}");
      const key = val.eventKey || row.configKey;
      if (seenEventKeys.has(key)) continue;
      if (provider !== "ALL" && String(val.provider || "").toUpperCase() !== provider.toUpperCase()) continue;
      if (!inRange(val.processedAt || val.claimedAt || row.updatedAt)) continue;
      webhookEvents.push({
        eventKey: key,
        eventName: val.eventName || "",
        provider: val.provider || "UNKNOWN",
        status: val.status || "UNKNOWN",
        outcome: val.outcome || null,
        error: val.error || null,
        latencyMs: null,
        timestamp: val.processedAt || val.failedAt || val.claimedAt || row.updatedAt,
        source: "LEGACY",
      });
    } catch {
      // skip
    }
  }
  webhookEvents = webhookEvents.sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp))).slice(0, limit);

  const avgLatencyMs =
    apiMetrics.length > 0
      ? Math.round(apiMetrics.reduce((s, m) => s + Number(m.durationMs || 0), 0) / apiMetrics.length)
      : null;

  return {
    summary: {
      apiRequestCount: apiMetrics.length,
      apiErrorCount: apiMetrics.filter((m) => m.isError).length,
      avgLatencyMs,
      webhookTotalCount: webhookEvents.length,
      webhookSuccessCount: webhookEvents.filter((w) => w.status === "PROCESSED").length,
      webhookFailedCount: webhookEvents.filter((w) => w.status === "FAILED").length,
      invalidSignatureCount: securityEvents.filter((s) => String(s.eventType).includes("INVALID_SIGNATURE")).length,
      replayAttemptCount: securityEvents.filter((s) => String(s.eventType).includes("REPLAY")).length,
      securityEventCount: securityEvents.length,
      errorLogCount: errorLogs.length,
    },
    apiMetrics: apiMetrics.slice(0, limit),
    errorLogs: errorLogs.slice(0, limit),
    securityEvents: securityEvents.slice(0, limit),
    webhookEvents,
  };
}

export async function safeRecordMerchantWebhookSecurityEvent({
  eventType,
  severity = "MEDIUM",
  businessId = null,
  summary,
  metadata = null,
}) {
  try {
    await recordPlatformSecurityEvent({
      eventType,
      severity,
      businessId,
      summary,
      metadata,
    });
  } catch {
    // telemetry must never break payment processing
  }
}

export async function safeRecordMerchantProviderError({
  module = "MERCHANT_PAYMENTS",
  errorType = "PROVIDER_ERROR",
  message,
  path = null,
  statusCode = 502,
}) {
  try {
    await recordPlatformErrorLog({
      source: "BACKEND",
      module,
      errorType,
      severity: "ERROR",
      message,
      path,
      statusCode,
    });
  } catch {
    // telemetry must never break payment processing
  }
}

export { getProviderMeta };
