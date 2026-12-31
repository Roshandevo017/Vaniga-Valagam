import { validateBooleans } from "@/lib/admin/inputValidation";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import {
  getPlatformConfigRecord,
  upsertPlatformConfigRecord,
} from "@/lib/admin/platformConfigStore";
import { isPlatformFeatureEnabledForBusiness } from "@/lib/admin/saasConfigService";
import { recordPlatformAudit } from "@/lib/admin/service";
import { isValidUuid } from "@/lib/branch/service";
import {
  getDefaultEventSettings,
  MESSAGING_EVENTS,
  MESSAGING_FEATURE_KEYS,
  parseCustomerConsent,
  TEMPLATE_APPROVAL_STATUSES,
} from "./catalog.js";
import { decryptSecret, encryptSecret, maskSecret } from "./crypto.js";
import {
  fetchWhatsAppTemplatesFromMeta,
  isWhatsAppConfigured,
} from "./providers/whatsapp.js";

const GLOBAL_CONFIG_KEY = "MESSAGING_GLOBAL_CONFIG";

function businessConfigKey(businessId) {
  return `MESSAGING_BIZ_CONFIG:${businessId}`;
}

function defaultGlobalConfig() {
  return {
    whatsapp: {
      enabled: false,
      apiVersion: "v21.0",
      wabaId: process.env.WHATSAPP_WABA_ID || "",
      phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || "",
      accessToken: process.env.WHATSAPP_ACCESS_TOKEN || "",
      appSecret: process.env.WHATSAPP_APP_SECRET || "",
      webhookVerifyToken: process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || "",
      fallbackToGlobal: true,
    },
    limits: {
      maxRetries: 3,
      retryBackoffMinutes: 5,
      defaultRateLimitPerMinute: 60,
    },
  };
}

function defaultBusinessConfig() {
  return {
    whatsapp: {
      enabled: false,
      useGlobalCredentials: true,
      apiVersion: "v21.0",
      wabaId: "",
      phoneNumberId: "",
      accessToken: "",
      appSecret: "",
      webhookVerifyToken: "",
      displayName: "",
    },
    preferences: {
      maxRetries: 3,
      dailySummaryEnabled: false,
      dailySummaryPhones: [],
      alertPhones: [],
      reservationExpiryLeadHours: 6,
    },
    events: getDefaultEventSettings(),
  };
}

function decryptProviderConfig(cfg) {
  if (!cfg || typeof cfg !== "object") return cfg;
  return {
    ...cfg,
    whatsapp: {
      ...(cfg.whatsapp || {}),
      accessToken: decryptSecret(cfg.whatsapp?.accessToken || ""),
      appSecret: decryptSecret(cfg.whatsapp?.appSecret || ""),
      webhookVerifyToken: decryptSecret(cfg.whatsapp?.webhookVerifyToken || ""),
    },
  };
}

function maskProviderConfig(cfg) {
  if (!cfg || typeof cfg !== "object") return cfg;
  const waToken = cfg.whatsapp?.accessToken || "";
  const waSecret = cfg.whatsapp?.appSecret || "";
  const waVerify = cfg.whatsapp?.webhookVerifyToken || "";
  return {
    ...cfg,
    whatsapp: {
      ...(cfg.whatsapp || {}),
      accessToken: "",
      hasAccessToken: Boolean(waToken),
      accessTokenMasked: maskSecret(waToken),
      appSecret: "",
      hasAppSecret: Boolean(waSecret),
      appSecretMasked: maskSecret(waSecret),
      webhookVerifyToken: "",
      hasWebhookVerifyToken: Boolean(waVerify),
      webhookVerifyTokenMasked: maskSecret(waVerify),
    },
  };
}

export async function getGlobalMessagingConfig({ includeSecrets = false } = {}) {
  const defaults = defaultGlobalConfig();
  const rec = await getPlatformConfigRecord(GLOBAL_CONFIG_KEY, defaults);
  const stored = rec.value || {};
  const merged = {
    whatsapp: { ...defaults.whatsapp, ...(stored.whatsapp || {}) },
    limits: { ...defaults.limits, ...(stored.limits || {}) },
  };
  const decrypted = decryptProviderConfig(merged);
  const status = {
    whatsappConfigured: isWhatsAppConfigured(decrypted.whatsapp),
  };
  return {
    config: includeSecrets ? decrypted : maskProviderConfig(decrypted),
    status,
    version: rec.version || 0,
    updatedAt: rec.updatedAt || null,
  };
}

export async function updateGlobalMessagingConfig(session, body) {
  const invalid = validateBooleans(body?.whatsapp, [
    "enabled",
    "clearAccessToken",
    "clearAppSecret",
    "clearWebhookVerifyToken",
    "fallbackToGlobal",
  ]);
  if (invalid) return invalid;
  const current = await getGlobalMessagingConfig({ includeSecrets: true });
  const prev = current.config;
  const waIn = body?.whatsapp || {};
  const limIn = body?.limits || {};

  const nextWaToken =
    waIn.clearAccessToken
      ? ""
      : typeof waIn.accessToken === "string" && waIn.accessToken.trim()
      ? waIn.accessToken.trim()
      : prev.whatsapp.accessToken;
  const nextWaSecret =
    waIn.clearAppSecret
      ? ""
      : typeof waIn.appSecret === "string" && waIn.appSecret.trim()
      ? waIn.appSecret.trim()
      : prev.whatsapp.appSecret;
  const nextWaVerify =
    waIn.clearWebhookVerifyToken
      ? ""
      : typeof waIn.webhookVerifyToken === "string" && waIn.webhookVerifyToken.trim()
      ? waIn.webhookVerifyToken.trim()
      : prev.whatsapp.webhookVerifyToken;

  const nextToSave = {
    whatsapp: {
      enabled: waIn.enabled !== undefined ? Boolean(waIn.enabled) : prev.whatsapp.enabled,
      apiVersion: String(waIn.apiVersion ?? prev.whatsapp.apiVersion ?? "v21.0").trim().slice(0, 12) || "v21.0",
      wabaId: String(waIn.wabaId ?? prev.whatsapp.wabaId ?? "").trim().slice(0, 80),
      phoneNumberId: String(waIn.phoneNumberId ?? prev.whatsapp.phoneNumberId ?? "").trim().slice(0, 80),
      accessToken: nextWaToken ? encryptSecret(nextWaToken) : "",
      appSecret: nextWaSecret ? encryptSecret(nextWaSecret) : "",
      webhookVerifyToken: nextWaVerify ? encryptSecret(nextWaVerify) : "",
      fallbackToGlobal: waIn.fallbackToGlobal !== undefined ? Boolean(waIn.fallbackToGlobal) : prev.whatsapp.fallbackToGlobal,
    },
    limits: {
      maxRetries: Math.max(0, Math.min(5, Number(limIn.maxRetries ?? prev.limits.maxRetries ?? 3))),
      retryBackoffMinutes: Math.max(1, Math.min(60, Number(limIn.retryBackoffMinutes ?? prev.limits.retryBackoffMinutes ?? 5))),
      defaultRateLimitPerMinute: Math.max(5, Math.min(1000, Number(limIn.defaultRateLimitPerMinute ?? prev.limits.defaultRateLimitPerMinute ?? 60))),
    },
  };

  await upsertPlatformConfigRecord({
    configKey: GLOBAL_CONFIG_KEY,
    category: "MESSAGING",
    value: nextToSave,
    updatedByUserId: session.user.id,
  });

  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: "GLOBAL_MESSAGING_CONFIG_UPDATED",
    targetType: "PLATFORM_CONFIG",
    summary: "Updated global WhatsApp Cloud API configuration",
    metadata: {
      whatsappEnabled: nextToSave.whatsapp.enabled,
    },
  });

  return { ok: true, ...(await getGlobalMessagingConfig({ includeSecrets: false })) };
}

export async function getBusinessMessagingConfig(businessId, { includeSecrets = false } = {}) {
  const defaults = defaultBusinessConfig();
  if (!isValidUuid(businessId)) {
    return {
      config: includeSecrets ? defaults : maskProviderConfig(defaults),
      status: { whatsappConfigured: false },
      version: 0,
      updatedAt: null,
    };
  }
  const [rec, global] = await Promise.all([
    getPlatformConfigRecord(businessConfigKey(businessId), defaults),
    getGlobalMessagingConfig({ includeSecrets: true }),
  ]);
  const stored = rec.value || {};
  const mergedEvents = { ...getDefaultEventSettings() };
  for (const [k, v] of Object.entries(stored.events || {})) {
    if (mergedEvents[k] && v && typeof v === "object") {
      mergedEvents[k] = {
        isEnabled: v.isEnabled !== undefined ? Boolean(v.isEnabled) : mergedEvents[k].isEnabled,
        channels: {
          WHATSAPP: v.channels?.WHATSAPP !== undefined ? Boolean(v.channels.WHATSAPP) : mergedEvents[k].channels.WHATSAPP,
        },
      };
    }
  }

  const merged = {
    whatsapp: { ...defaults.whatsapp, ...(stored.whatsapp || {}) },
    preferences: { ...defaults.preferences, ...(stored.preferences || {}) },
    events: mergedEvents,
  };
  const decrypted = decryptProviderConfig(merged);

  const effectiveWa =
    decrypted.whatsapp.useGlobalCredentials && global.config.whatsapp.fallbackToGlobal
      ? { ...global.config.whatsapp, enabled: decrypted.whatsapp.enabled && global.config.whatsapp.enabled }
      : decrypted.whatsapp;

  const status = {
    whatsappConfigured: isWhatsAppConfigured(effectiveWa),
    whatsappSource: decrypted.whatsapp.useGlobalCredentials ? "GLOBAL" : "BUSINESS",
    globalWhatsappAvailable: global.status.whatsappConfigured,
  };

  return {
    config: includeSecrets ? decrypted : maskProviderConfig(decrypted),
    effectiveProviders: includeSecrets ? { whatsapp: effectiveWa } : undefined,
    status,
    version: rec.version || 0,
    updatedAt: rec.updatedAt || null,
  };
}

function cleanPhoneArray(arr) {
  if (!Array.isArray(arr)) return [];
  return Array.from(
    new Set(
      arr
        .map((s) => String(s || "").trim())
        .filter((s) => s.length >= 8 && s.length <= 20)
    )
  ).slice(0, 10);
}

export async function updateBusinessMessagingConfig(session, body) {
  const businessId = session.business?.id;
  if (!isValidUuid(businessId)) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Active business context required." };
  }

  const current = await getBusinessMessagingConfig(businessId, { includeSecrets: true });
  const prev = current.config;
  const waIn = body?.whatsapp || {};
  const prefIn = body?.preferences || {};
  const evIn = body?.events || {};

  const nextWaToken =
    waIn.clearAccessToken
      ? ""
      : typeof waIn.accessToken === "string" && waIn.accessToken.trim()
      ? waIn.accessToken.trim()
      : prev.whatsapp.accessToken;
  const nextWaSecret =
    waIn.clearAppSecret
      ? ""
      : typeof waIn.appSecret === "string" && waIn.appSecret.trim()
      ? waIn.appSecret.trim()
      : prev.whatsapp.appSecret;
  const nextWaVerify =
    waIn.clearWebhookVerifyToken
      ? ""
      : typeof waIn.webhookVerifyToken === "string" && waIn.webhookVerifyToken.trim()
      ? waIn.webhookVerifyToken.trim()
      : prev.whatsapp.webhookVerifyToken;

  const events = { ...prev.events };
  for (const def of MESSAGING_EVENTS) {
    if (evIn[def.key] && typeof evIn[def.key] === "object") {
      events[def.key] = {
        isEnabled: evIn[def.key].isEnabled !== undefined ? Boolean(evIn[def.key].isEnabled) : events[def.key].isEnabled,
        channels: {
          WHATSAPP: evIn[def.key].channels?.WHATSAPP !== undefined ? Boolean(evIn[def.key].channels.WHATSAPP) : events[def.key].channels.WHATSAPP,
        },
      };
    }
  }

  const nextToSave = {
    whatsapp: {
      enabled: waIn.enabled !== undefined ? Boolean(waIn.enabled) : prev.whatsapp.enabled,
      useGlobalCredentials: waIn.useGlobalCredentials !== undefined ? Boolean(waIn.useGlobalCredentials) : prev.whatsapp.useGlobalCredentials,
      apiVersion: String(waIn.apiVersion ?? prev.whatsapp.apiVersion ?? "v21.0").trim().slice(0, 12) || "v21.0",
      wabaId: String(waIn.wabaId ?? prev.whatsapp.wabaId ?? "").trim().slice(0, 80),
      phoneNumberId: String(waIn.phoneNumberId ?? prev.whatsapp.phoneNumberId ?? "").trim().slice(0, 80),
      accessToken: nextWaToken ? encryptSecret(nextWaToken) : "",
      appSecret: nextWaSecret ? encryptSecret(nextWaSecret) : "",
      webhookVerifyToken: nextWaVerify ? encryptSecret(nextWaVerify) : "",
      displayName: String(waIn.displayName ?? prev.whatsapp.displayName ?? "").trim().slice(0, 100),
    },
    preferences: {
      maxRetries: Math.max(0, Math.min(5, Number(prefIn.maxRetries ?? prev.preferences.maxRetries ?? 3))),
      dailySummaryEnabled: prefIn.dailySummaryEnabled !== undefined ? Boolean(prefIn.dailySummaryEnabled) : prev.preferences.dailySummaryEnabled,
      dailySummaryPhones: prefIn.dailySummaryPhones !== undefined ? cleanPhoneArray(prefIn.dailySummaryPhones) : prev.preferences.dailySummaryPhones,
      alertPhones: prefIn.alertPhones !== undefined ? cleanPhoneArray(prefIn.alertPhones) : prev.preferences.alertPhones,
      reservationExpiryLeadHours: Math.max(1, Math.min(72, Number(prefIn.reservationExpiryLeadHours ?? prev.preferences.reservationExpiryLeadHours ?? 6))),
    },
    events,
  };

  await upsertPlatformConfigRecord({
    configKey: businessConfigKey(businessId),
    category: "MESSAGING_BIZ",
    value: nextToSave,
    updatedByUserId: session.user.id,
  });

  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: "BUSINESS_MESSAGING_CONFIG_UPDATED",
    targetType: "BUSINESS",
    targetId: businessId,
    businessName: session.business?.name || null,
    summary: `Updated WhatsApp notification settings for ${session.business?.name || businessId}`,
  });

  return { ok: true, ...(await getBusinessMessagingConfig(businessId, { includeSecrets: false })) };
}

/**
 * Resolves configured WhatsApp webhook secrets & verify tokens across global and
 * custom business credentials (server-side only; never exposed to clients).
 */
export async function resolveWhatsAppWebhookCredentials() {
  const globalBundle = await getGlobalMessagingConfig({ includeSecrets: true });
  const appSecrets = [];
  const verifyTokens = [];
  const phoneNumberToBusiness = new Map();

  if (globalBundle.config.whatsapp?.appSecret) {
    appSecrets.push({
      scope: "GLOBAL",
      businessId: null,
      secret: String(globalBundle.config.whatsapp.appSecret).trim(),
    });
  } else if (process.env.WHATSAPP_APP_SECRET) {
    appSecrets.push({
      scope: "GLOBAL",
      businessId: null,
      secret: String(process.env.WHATSAPP_APP_SECRET).trim(),
    });
  }

  if (globalBundle.config.whatsapp?.webhookVerifyToken) {
    verifyTokens.push(String(globalBundle.config.whatsapp.webhookVerifyToken).trim());
  } else if (process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN) {
    verifyTokens.push(String(process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN).trim());
  }

  try {
    const data = await executeAdminGraphql(
      `query ListCustomBizWaConfigs {
        platformConfigs(where: { category: { eq: "MESSAGING_BIZ" } }, limit: 500) {
          configKey
          valueJson
        }
      }`,
      {}
    );
    for (const row of data?.platformConfigs || []) {
      const businessId = String(row.configKey || "").replace("MESSAGING_BIZ_CONFIG:", "");
      if (!isValidUuid(businessId)) continue;
      let parsed = {};
      try {
        parsed = JSON.parse(row.valueJson || "{}");
      } catch {
        continue;
      }
      const wa = parsed?.whatsapp;
      if (!wa || wa.useGlobalCredentials !== false) continue;
      if (wa.phoneNumberId) {
        phoneNumberToBusiness.set(String(wa.phoneNumberId).trim(), businessId);
      }
      const bizSecret = decryptSecret(wa.appSecret || "");
      if (bizSecret) {
        appSecrets.push({ scope: "BUSINESS", businessId, secret: bizSecret });
      }
      const bizVerify = decryptSecret(wa.webhookVerifyToken || "");
      if (bizVerify) {
        verifyTokens.push(bizVerify);
      }
    }
  } catch {
    // Non-fatal: global credentials still apply
  }

  return { appSecrets, verifyTokens, phoneNumberToBusiness };
}

/**
 * Subscription-based feature permission check for WhatsApp notifications.
 */
export async function checkBusinessMessagingEntitlement(businessId, channel = "WHATSAPP") {
  const featureKey =
    channel === "WHATSAPP"
      ? MESSAGING_FEATURE_KEYS.WHATSAPP
      : MESSAGING_FEATURE_KEYS.AUTOMATION;

  let planCode = "FREE";
  try {
    const data = await executeAdminGraphql(
      `query GetBizLatestPlan($businessId: UUID!) {
        businessSubscriptions(where: { businessId: { eq: $businessId } }) {
          planCode
          status
          createdAt
        }
      }`,
      { businessId }
    );
    const subs = (data?.businessSubscriptions || []).sort((a, b) =>
      String(b.createdAt).localeCompare(String(a.createdAt))
    );
    const active = subs.find((s) => s.status === "ACTIVE" || s.status === "TRIAL") || subs[0];
    if (active?.planCode) planCode = active.planCode;
  } catch {
    // fallback FREE
  }

  const allowed = await isPlatformFeatureEnabledForBusiness(businessId, planCode, featureKey);
  return { allowed, planCode, featureKey };
}

// ---------------------------------------------------------------------------
// Template Management (Reusing existing NotificationTemplate & Versions)
// ---------------------------------------------------------------------------

function parseTemplateMeta(raw) {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : { variables: Array.isArray(parsed) ? parsed : [] };
  } catch {
    return {};
  }
}

export function buildTemplateKey(channel, eventKey, businessId = null) {
  const ch = String(channel || "WHATSAPP").toLowerCase();
  const ev = String(eventKey || "custom").toLowerCase();
  if (businessId && isValidUuid(businessId)) {
    return `biz:${businessId.slice(0, 8)}:${ch}:${ev}`.slice(0, 80);
  }
  return `global:${ch}:${ev}`.slice(0, 80);
}

export async function listMessagingTemplates({ businessId = null, channel = null, includeGlobal = true } = {}) {
  const data = await executeAdminGraphql(
    `query ListMsgTemplates {
      notificationTemplates {
        id
        templateKey
        channel
        name
        subject
        bodyHtml
        bodyText
        variablesJson
        version
        isActive
        updatedAt
      }
    }`,
    {}
  );
  const rows = (data?.notificationTemplates || [])
    .filter((t) => String(t.channel || "").toUpperCase() === "WHATSAPP")
    .filter((t) => !channel || String(t.channel).toUpperCase() === String(channel).toUpperCase())
    .map((t) => {
      const meta = parseTemplateMeta(t.variablesJson);
      const approvalStatus = meta.approvalStatus || "NOT_SUBMITTED";
      const isMetaApproved = approvalStatus === "APPROVED" && Boolean(meta.metaTemplateName || t.subject);
      return {
        id: t.id,
        templateKey: t.templateKey,
        channel: "WHATSAPP",
        name: t.name,
        subject: t.subject,
        bodyText: t.bodyText,
        version: t.version || 1,
        isActive: Boolean(t.isActive),
        updatedAt: t.updatedAt,
        businessId: meta.businessId || null,
        eventKey: meta.eventKey || null,
        metaTemplateName: meta.metaTemplateName || t.subject || "",
        language: meta.language || "en_US",
        category: meta.category || "UTILITY",
        approvalStatus,
        isMetaApproved,
        source: isMetaApproved ? "META_APPROVED" : "LOCAL",
        variables: Array.isArray(meta.variables) ? meta.variables : [],
        rejectionReason: meta.rejectionReason || null,
        scope: meta.businessId ? "BUSINESS" : "GLOBAL",
      };
    });

  const filtered = businessId
    ? rows.filter((t) => t.businessId === businessId || (includeGlobal && !t.businessId))
    : rows;

  // Build effective defaults list so UI always shows every supported event clearly
  const defaults = [];
  if (!channel || String(channel).toUpperCase() === "WHATSAPP") {
    for (const ev of MESSAGING_EVENTS) {
      const existingBiz = businessId
        ? filtered.find((t) => t.businessId === businessId && t.eventKey === ev.key)
        : null;
      const existingGlobal = filtered.find((t) => !t.businessId && t.eventKey === ev.key);
      if (!existingBiz && !existingGlobal) {
        defaults.push({
          id: null,
          templateKey: buildTemplateKey("WHATSAPP", ev.key, businessId),
          channel: "WHATSAPP",
          name: `${ev.label} (WHATSAPP)`,
          subject: ev.defaultTemplateName,
          bodyText: ev.defaultBody,
          version: 0,
          isActive: true,
          businessId: businessId || null,
          eventKey: ev.key,
          metaTemplateName: ev.defaultTemplateName,
          language: "en_US",
          category: ev.category,
          approvalStatus: "NOT_SUBMITTED",
          isMetaApproved: false,
          source: "LOCAL_DEFAULT",
          variables: ev.variables,
          scope: "DEFAULT",
        });
      }
    }
  }

  return {
    templates: filtered.sort((a, b) => a.name.localeCompare(b.name)),
    defaults,
  };
}

export async function saveMessagingTemplate(session, body, { scope = "BUSINESS" } = {}) {
  const businessId = scope === "GLOBAL" ? null : session.business?.id;
  if (scope === "BUSINESS" && !isValidUuid(businessId)) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Active business context required." };
  }

  const channel = String(body?.channel || "WHATSAPP").toUpperCase();
  if (channel !== "WHATSAPP") {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Only WHATSAPP templates are supported." };
  }
  const eventKey = String(body?.eventKey || "").toUpperCase();
  const name = String(body?.name || `${eventKey} (WHATSAPP)`).trim().slice(0, 120);
  const bodyText = String(body?.bodyText || "").trim().slice(0, 2000);
  if (!bodyText) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Template body text is required." };
  }

  const metaTemplateName = String(body?.metaTemplateName || "").trim().slice(0, 100);
  const language = String(body?.language || "en_US").trim().slice(0, 16) || "en_US";
  const category = ["UTILITY", "MARKETING", "AUTHENTICATION"].includes(String(body?.category || "").toUpperCase())
    ? String(body.category).toUpperCase()
    : "UTILITY";
  // Locally saved templates never self-promote to Meta APPROVED; status comes from Meta sync/webhook.
  const requestedApproval = String(body?.approvalStatus || "").toUpperCase();
  const approvalStatus =
    scope === "GLOBAL" && TEMPLATE_APPROVAL_STATUSES.includes(requestedApproval)
      ? requestedApproval
      : "NOT_SUBMITTED";
  const variables = Array.isArray(body?.variables)
    ? body.variables.map((v) => String(v || "").trim()).filter(Boolean).slice(0, 20)
    : Array.from(bodyText.matchAll(/\{\{(\w+)\}\}/g)).map((m) => m[1]);
  const isActive = body?.isActive !== undefined ? Boolean(body.isActive) : true;

  const templateKey = body?.templateKey
    ? String(body.templateKey).trim().slice(0, 80)
    : buildTemplateKey(channel, eventKey || name.replace(/\W+/g, "_"), businessId);

  const metaJson = JSON.stringify({
    businessId,
    eventKey: eventKey || null,
    metaTemplateName,
    language,
    category,
    approvalStatus,
    variables,
    rejectionReason: body?.rejectionReason ? String(body.rejectionReason).slice(0, 250) : null,
  });

  const existingData = await executeAdminGraphql(
    `query FindTplByKey($key: String!) {
      notificationTemplates(where: { templateKey: { eq: $key } }, limit: 1) {
        id
        subject
        bodyHtml
        bodyText
        version
      }
    }`,
    { key: templateKey }
  );
  const existing = existingData?.notificationTemplates?.[0];
  const subject = metaTemplateName || name;

  if (existing) {
    const nextVersion = Number(existing.version || 1) + 1;
    await executeAdminGraphql(
      `mutation SaveMsgTplVer($templateId: UUID!, $version: Int!, $subject: String!, $bodyHtml: String!, $bodyText: String!, $updatedByUserId: UUID) {
        notificationTemplateVersion_insert(data: {
          templateId: $templateId, version: $version, subject: $subject,
          bodyHtml: $bodyHtml, bodyText: $bodyText, updatedByUserId: $updatedByUserId
        })
      }`,
      {
        templateId: existing.id,
        version: existing.version || 1,
        subject: existing.subject || "",
        bodyHtml: existing.bodyHtml || "",
        bodyText: existing.bodyText || "",
        updatedByUserId: session.user.id,
      }
    );
    await executeAdminGraphql(
      `mutation UpdateMsgTpl(
        $id: UUID!, $name: String!, $subject: String!, $bodyText: String!,
        $variablesJson: String!, $isActive: Boolean!, $version: Int!,
        $updatedByUserId: UUID, $updatedAt: Timestamp!
      ) {
        notificationTemplate_update(id: $id, data: {
          name: $name, subject: $subject, bodyHtml: $bodyText, bodyText: $bodyText,
          variablesJson: $variablesJson, isActive: $isActive, version: $version,
          updatedByUserId: $updatedByUserId, updatedAt: $updatedAt
        })
      }`,
      {
        id: existing.id,
        name,
        subject,
        bodyText,
        variablesJson: metaJson,
        isActive,
        version: nextVersion,
        updatedByUserId: session.user.id,
        updatedAt: new Date().toISOString(),
      }
    );
  } else {
    await executeAdminGraphql(
      `mutation InsertMsgTpl(
        $templateKey: String!, $channel: String!, $name: String!, $subject: String!,
        $bodyText: String!, $variablesJson: String!, $isActive: Boolean!, $updatedByUserId: UUID
      ) {
        notificationTemplate_insert(data: {
          templateKey: $templateKey, channel: $channel, name: $name, subject: $subject,
          bodyHtml: $bodyText, bodyText: $bodyText, variablesJson: $variablesJson,
          version: 1, isActive: $isActive, updatedByUserId: $updatedByUserId
        })
      }`,
      {
        templateKey,
        channel,
        name,
        subject,
        bodyText,
        variablesJson: metaJson,
        isActive,
        updatedByUserId: session.user.id,
      }
    );
  }

  return { ok: true, ...(await listMessagingTemplates({ businessId, includeGlobal: true })) };
}

export async function syncWhatsAppTemplateStatuses(session, businessId = null) {
  const providerCfg = businessId
    ? (await getBusinessMessagingConfig(businessId, { includeSecrets: true })).effectiveProviders?.whatsapp
    : (await getGlobalMessagingConfig({ includeSecrets: true })).config.whatsapp;

  const metaRes = await fetchWhatsAppTemplatesFromMeta(providerCfg);
  if (!metaRes.ok) return metaRes;

  const { templates } = await listMessagingTemplates({ businessId, channel: "WHATSAPP", includeGlobal: true });
  let updatedCount = 0;

  for (const remote of metaRes.templates) {
    const match = templates.find(
      (t) =>
        t.id &&
        t.metaTemplateName &&
        t.metaTemplateName.toLowerCase() === String(remote.name || "").toLowerCase()
    );
    if (!match) continue;
    const statusMap = {
      APPROVED: "APPROVED",
      PENDING: "PENDING",
      REJECTED: "REJECTED",
      PAUSED: "PAUSED",
    };
    const nextApproval = statusMap[String(remote.status || "").toUpperCase()] || "PENDING";
    const metaJson = JSON.stringify({
      businessId: match.businessId,
      eventKey: match.eventKey,
      metaTemplateName: match.metaTemplateName,
      language: remote.language || match.language,
      category: remote.category || match.category,
      approvalStatus: nextApproval,
      variables: match.variables,
      rejectionReason: remote.rejected_reason || null,
    });
    await executeAdminGraphql(
      `mutation SyncTplMeta($id: UUID!, $variablesJson: String!, $updatedAt: Timestamp!) {
        notificationTemplate_update(id: $id, data: { variablesJson: $variablesJson, updatedAt: $updatedAt })
      }`,
      { id: match.id, variablesJson: metaJson, updatedAt: new Date().toISOString() }
    );
    updatedCount += 1;
  }

  return {
    ok: true,
    syncedCount: updatedCount,
    remoteCount: metaRes.templates.length,
    templates: (await listMessagingTemplates({ businessId, channel: "WHATSAPP", includeGlobal: true })).templates,
  };
}

export async function updateCustomerMessagingConsent({ businessId, customerId, consentPatch }) {
  if (!isValidUuid(businessId) || !isValidUuid(customerId)) {
    return { ok: false, status: 422, message: "Valid businessId and customerId are required." };
  }
  const data = await executeAdminGraphql(
    `query GetCustConsent($id: UUID!) {
      customer(id: $id) { id businessId communicationPreferencesJson }
    }`,
    { id: customerId }
  );
  const cust = data?.customer;
  if (!cust || cust.businessId !== businessId) {
    return { ok: false, status: 404, message: "Customer not found in this business." };
  }
  const current = parseCustomerConsent(cust.communicationPreferencesJson);
  const nowIso = new Date().toISOString();
  const next = {
    ...current,
    ...(consentPatch.whatsappOptIn !== undefined ? { whatsappOptIn: Boolean(consentPatch.whatsappOptIn) } : {}),
    ...(consentPatch.marketingOptIn !== undefined ? { marketingOptIn: Boolean(consentPatch.marketingOptIn) } : {}),
    ...(consentPatch.marketingOptOut === true
      ? {
          marketingOptIn: false,
          marketingOptedOutAt: nowIso,
          optOutReason: String(consentPatch.reason || "Promotional opt-out").slice(0, 120),
        }
      : consentPatch.marketingOptOut === false
      ? { marketingOptedOutAt: null }
      : {}),
    ...(consentPatch.optOut === true
      ? {
          optedOutAt: nowIso,
          marketingOptedOutAt: nowIso,
          optOutReason: String(consentPatch.reason || "Customer opt-out").slice(0, 120),
          marketingOptIn: false,
        }
      : consentPatch.optOut === false
      ? { optedOutAt: null, marketingOptedOutAt: null, optOutReason: null }
      : {}),
    updatedAt: nowIso,
  };

  await executeAdminGraphql(
    `mutation UpdateCustConsent($id: UUID!, $json: String!, $updatedAt: Timestamp!) {
      customer_update(id: $id, data: { communicationPreferencesJson: $json, updatedAt: $updatedAt })
    }`,
    { id: customerId, json: JSON.stringify(next), updatedAt: new Date().toISOString() }
  );

  return { ok: true, consent: next };
}
