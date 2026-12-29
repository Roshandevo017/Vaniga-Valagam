import crypto from "node:crypto";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { isValidUuid } from "@/lib/branch/service";
import { normalizePhoneToE164 } from "@/lib/phone";
import {
  buildOrderedTemplateParams,
  evaluateCustomerConsent,
  EVENT_MAP,
  MESSAGING_EVENTS,
  renderTemplateString,
} from "./catalog.js";
import {
  checkBusinessMessagingEntitlement,
  getBusinessMessagingConfig,
  getGlobalMessagingConfig,
  listMessagingTemplates,
} from "./configStore.js";
import {
  decryptSecret,
  encryptSecret,
  maskPhoneNumber,
} from "./crypto.js";
import {
  checkWhatsAppProviderHealth,
  sendWhatsAppCloudMessage,
} from "./providers/whatsapp.js";
import { checkSmsProviderHealth, sendSmsMessage } from "./providers/sms.js";

export const DISPATCH_TARGET_TYPE = "MESSAGING_DISPATCH";

function parseJsonSafe(raw, fallback = {}) {
  if (!raw || typeof raw !== "string") return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function resolveEffectiveTemplate({ businessId, channel, eventKey }) {
  const { templates } = await listMessagingTemplates({
    businessId,
    channel,
    includeGlobal: true,
  });
  const bizTpl = templates.find(
    (t) => t.businessId === businessId && t.eventKey === eventKey && t.isActive
  );
  if (bizTpl) return bizTpl;
  const globalTpl = templates.find(
    (t) => !t.businessId && t.eventKey === eventKey && t.isActive
  );
  if (globalTpl) return globalTpl;

  const ev = EVENT_MAP.get(eventKey);
  if (!ev) return null;
  return {
    id: null,
    channel,
    eventKey,
    name: ev.label,
    metaTemplateName: ev.defaultTemplateName,
    language: "en_US",
    category: ev.category,
    approvalStatus: channel === "WHATSAPP" ? "NOT_SUBMITTED" : "APPROVED",
    bodyText: ev.defaultBody,
    variables: ev.variables,
    dltTemplateId: "",
  };
}

async function findExistingDispatchByIdempotency(businessId, idempotencyKey) {
  if (!idempotencyKey) return null;
  const data = await executeAdminGraphql(
    `query FindMsgByIdempotency($businessId: UUID!, $reason: String!) {
      platformAuditLogs(
        where: {
          _and: [
            { targetType: { eq: "MESSAGING_DISPATCH" } },
            { targetId: { eq: $businessId } },
            { reason: { eq: $reason } }
          ]
        }
        limit: 1
      ) {
        id
        result
        metadataJson
      }
    }`,
    { businessId, reason: String(idempotencyKey).slice(0, 255) }
  );
  return data?.platformAuditLogs?.[0] || null;
}

async function persistDispatchRecord({
  businessId,
  actorUserId = null,
  action,
  businessName = null,
  idempotencyKey,
  result,
  summary,
  metadata,
}) {
  const res = await executeAdminGraphql(
    `mutation InsertMsgDispatch(
      $actorUserId: UUID
      $action: String!
      $targetId: UUID
      $businessName: String
      $reason: String
      $result: String!
      $summary: String!
      $metadataJson: String!
    ) {
      platformAuditLog_insert(
        data: {
          actorUserId: $actorUserId
          action: $action
          targetType: "MESSAGING_DISPATCH"
          targetId: $targetId
          businessName: $businessName
          reason: $reason
          result: $result
          summary: $summary
          metadataJson: $metadataJson
        }
      )
    }`,
    {
      actorUserId: isValidUuid(actorUserId) ? actorUserId : null,
      action: String(action).slice(0, 60),
      targetId: isValidUuid(businessId) ? businessId : null,
      businessName: businessName ? String(businessName).slice(0, 150) : null,
      reason: idempotencyKey ? String(idempotencyKey).slice(0, 255) : null,
      result: String(result).slice(0, 20),
      summary: String(summary).slice(0, 255),
      metadataJson: JSON.stringify(metadata || {}),
    }
  );
  return res?.platformAuditLog_insert?.id || null;
}

async function updateDispatchRecord({ id, result, summary, metadata }) {
  await executeAdminGraphql(
    `mutation UpdateMsgDispatch($id: UUID!, $result: String!, $summary: String!, $metadataJson: String!) {
      platformAuditLog_update(
        id: $id
        data: {
          result: $result
          summary: $summary
          metadataJson: $metadataJson
        }
      )
    }`,
    {
      id,
      result: String(result).slice(0, 20),
      summary: String(summary).slice(0, 255),
      metadataJson: JSON.stringify(metadata || {}),
    }
  );
}

/**
 * Centralized multi-tenant WhatsApp Business & SMS Notification Dispatcher.
 * Enforces: tenant isolation, event toggles, subscription permissions,
 * customer consent/opt-out, idempotency, real provider calls, and honest statuses.
 */
export async function dispatchNotificationEvent({
  businessId,
  branchId = null,
  businessName = null,
  eventKey,
  channels = null,
  recipientPhone,
  recipientName = "",
  customerId = null,
  customerConsentJson = null,
  variables = {},
  documentUrl = null,
  documentFilename = null,
  referenceType = null,
  referenceId = null,
  idempotencyKey = null,
  actorUserId = null,
  forceResend = false,
}) {
  if (!isValidUuid(businessId)) {
    return { ok: false, error: "Valid businessId is required.", results: [] };
  }
  const eventDef = EVENT_MAP.get(eventKey);
  if (!eventDef) {
    return { ok: false, error: `Unknown notification event: ${eventKey}`, results: [] };
  }

  const normalizedPhone = normalizePhoneToE164(recipientPhone);
  if (!normalizedPhone) {
    return { ok: false, error: "A valid recipient phone number is required.", results: [] };
  }

  const bizCfgBundle = await getBusinessMessagingConfig(businessId, { includeSecrets: true });
  const bizCfg = bizCfgBundle.config;
  const eventCfg = bizCfg.events?.[eventKey] || {
    isEnabled: eventDef.defaultEnabled,
    channels: eventDef.defaultChannels,
  };

  // Fetch business name & customer consent if not passed
  let resolvedBizName = businessName || "Business";
  let resolvedConsentJson = customerConsentJson;
  try {
    if (!businessName || (customerId && customerConsentJson === null)) {
      const lookups = await executeAdminGraphql(
        `query MsgDispatchLookups($businessId: UUID!, $hasCustomer: Boolean!, $customerId: UUID!) {
          business(id: $businessId) { id name }
          customer(id: $customerId) @include(if: $hasCustomer) { id businessId communicationPreferencesJson }
        }`,
        {
          businessId,
          hasCustomer: Boolean(customerId && isValidUuid(customerId)),
          customerId: customerId && isValidUuid(customerId) ? customerId : businessId,
        }
      );
      if (!businessName && lookups?.business?.name) resolvedBizName = lookups.business.name;
      if (customerId && lookups?.customer && lookups.customer.businessId === businessId) {
        resolvedConsentJson = lookups.customer.communicationPreferencesJson;
      }
    }
  } catch {
    // non-fatal lookup fallback
  }

  const selectedChannels = Array.isArray(channels)
    ? channels.map((c) => String(c).toUpperCase()).filter((c) => ["WHATSAPP", "SMS"].includes(c))
    : ["WHATSAPP", "SMS"].filter((ch) => Boolean(eventCfg.channels?.[ch]));

  if (selectedChannels.length === 0) {
    return { ok: true, skipped: true, reason: "NO_CHANNELS_ENABLED", results: [] };
  }

  const mergedVars = {
    businessName: resolvedBizName,
    customerName: recipientName || "Customer",
    ...variables,
  };

  const results = [];

  for (const channel of selectedChannels) {
    const channelIdemKey = idempotencyKey
      ? `${eventKey}:${channel}:${idempotencyKey}`.slice(0, 255)
      : `${eventKey}:${channel}:${referenceId || crypto.randomUUID()}:${normalizedPhone.slice(-6)}`.slice(0, 255);

    if (!forceResend && idempotencyKey) {
      const existing = await findExistingDispatchByIdempotency(businessId, channelIdemKey);
      if (existing && ["SENT", "DELIVERED", "READ"].includes(existing.result)) {
        results.push({
          channel,
          status: "SKIPPED_DUPLICATE",
          dispatchId: existing.id,
          idempotencyKey: channelIdemKey,
        });
        continue;
      }
    }

    const baseMeta = {
      businessId,
      branchId: branchId || null,
      eventKey,
      channel,
      recipientMasked: maskPhoneNumber(normalizedPhone),
      customerId: customerId || null,
      referenceType: referenceType || null,
      referenceId: referenceId || null,
      idempotencyKey: channelIdemKey,
      attempts: 1,
      maxRetries: Number(bizCfg.preferences?.maxRetries ?? 3),
      documentFilename: documentFilename || null,
      bodyRedacted: true,
      createdAt: new Date().toISOString(),
    };

    // 1. Event enabled/disabled check
    if (!eventCfg.isEnabled) {
      const id = await persistDispatchRecord({
        businessId,
        actorUserId,
        action: `${channel}_MESSAGE`,
        businessName: resolvedBizName,
        idempotencyKey: channelIdemKey,
        result: "SKIPPED_DISABLED",
        summary: `${eventDef.label} (${channel}) skipped: event disabled`,
        metadata: { ...baseMeta, status: "SKIPPED_DISABLED", errorMessage: "Event is disabled in business notification settings." },
      });
      results.push({ channel, status: "SKIPPED_DISABLED", dispatchId: id });
      continue;
    }

    // 2. Customer consent / opt-out check
    if (eventDef.audience === "CUSTOMER" || customerId) {
      const consent = evaluateCustomerConsent(resolvedConsentJson, channel, {
        isPromotional: Boolean(eventDef.requiresMarketingConsent),
      });
      if (!consent.allowed) {
        const id = await persistDispatchRecord({
          businessId,
          actorUserId,
          action: `${channel}_MESSAGE`,
          businessName: resolvedBizName,
          idempotencyKey: channelIdemKey,
          result: "OPTED_OUT",
          summary: `${eventDef.label} (${channel}) blocked: ${consent.reason}`,
          metadata: { ...baseMeta, status: "OPTED_OUT", errorMessage: consent.reason },
        });
        results.push({ channel, status: "OPTED_OUT", reason: consent.reason, dispatchId: id });
        continue;
      }
    }

    // 3. Subscription-based feature permission check
    const entitlement = await checkBusinessMessagingEntitlement(businessId, channel);
    if (!entitlement.allowed) {
      const id = await persistDispatchRecord({
        businessId,
        actorUserId,
        action: `${channel}_MESSAGE`,
        businessName: resolvedBizName,
        idempotencyKey: channelIdemKey,
        result: "PLAN_RESTRICTED",
        summary: `${eventDef.label} (${channel}) blocked: feature not in ${entitlement.planCode} plan`,
        metadata: { ...baseMeta, status: "PLAN_RESTRICTED", planCode: entitlement.planCode, featureKey: entitlement.featureKey },
      });
      results.push({ channel, status: "PLAN_RESTRICTED", planCode: entitlement.planCode, dispatchId: id });
      continue;
    }

    // 4. Resolve template & send via real provider
    const template = await resolveEffectiveTemplate({ businessId, channel, eventKey });
    const renderedBody = renderTemplateString(template?.bodyText || eventDef.defaultBody, mergedVars);
    let sendRes;

    if (channel === "WHATSAPP") {
      const waConfig = bizCfgBundle.effectiveProviders?.whatsapp || {};
      const useApprovedTemplate =
        template?.metaTemplateName && template?.approvalStatus === "APPROVED" && !documentUrl;

      sendRes = await sendWhatsAppCloudMessage({
        config: waConfig,
        toPhone: normalizedPhone,
        templateName: useApprovedTemplate ? template.metaTemplateName : null,
        languageCode: template?.language || "en_US",
        bodyParameters: useApprovedTemplate
          ? buildOrderedTemplateParams(template.variables || eventDef.variables, mergedVars)
          : [],
        textBody: renderedBody,
        documentUrl,
        documentFilename,
        documentCaption: documentUrl ? renderedBody : null,
      });
    } else {
      const smsConfig = bizCfgBundle.effectiveProviders?.sms || {};
      sendRes = await sendSmsMessage({
        config: smsConfig,
        toPhone: normalizedPhone,
        messageBody: renderedBody,
        dltTemplateId: template?.dltTemplateId || null,
      });
    }

    const nextRetryAt =
      !sendRes.ok && sendRes.retryable && baseMeta.attempts < baseMeta.maxRetries
        ? new Date(Date.now() + 5 * 60_000).toISOString()
        : null;

    const finalStatus = sendRes.ok
      ? "SENT"
      : sendRes.status === "CONFIG_REQUIRED"
      ? "CONFIG_REQUIRED"
      : nextRetryAt
      ? "RETRYING"
      : "FAILED";

    const encryptedRetryPayload =
      !sendRes.ok &&
      ["RETRYING", "FAILED", "CONFIG_REQUIRED"].includes(finalStatus)
        ? encryptSecret(
            JSON.stringify({
              recipientPhone: normalizedPhone,
              renderedBody: renderedBody.slice(0, 1000),
              documentUrl: documentUrl || null,
              documentFilename: documentFilename || null,
            })
          )
        : null;

    const id = await persistDispatchRecord({
      businessId,
      actorUserId,
      action: `${channel}_MESSAGE`,
      businessName: resolvedBizName,
      idempotencyKey: channelIdemKey,
      result: finalStatus,
      summary: sendRes.ok
        ? `Sent ${eventDef.label} via ${channel} to ${baseMeta.recipientMasked}`
        : `${eventDef.label} via ${channel} [${finalStatus}]: ${sendRes.error || "Delivery failed"}`,
      metadata: {
        ...baseMeta,
        status: finalStatus,
        provider: sendRes.provider || null,
        providerMessageId: sendRes.providerMessageId || null,
        latencyMs: sendRes.latencyMs || null,
        statusCode: sendRes.statusCode || null,
        templateName: template?.metaTemplateName || null,
        bodyLength: renderedBody.length,
        ...(encryptedRetryPayload ? { encryptedRetryPayload } : {}),
        errorMessage: sendRes.error || null,
        retryable: Boolean(sendRes.retryable),
        nextRetryAt,
        sentAt: sendRes.ok ? new Date().toISOString() : null,
      },
    });

    results.push({
      channel,
      ok: Boolean(sendRes.ok),
      status: finalStatus,
      providerMessageId: sendRes.providerMessageId || null,
      error: sendRes.error || null,
      dispatchId: id,
    });
  }

  return {
    ok: results.some((r) => r.ok || r.status === "SKIPPED_DUPLICATE"),
    results,
  };
}

export async function listDeliveryLogs({
  businessId = null,
  channel = "ALL",
  status = "ALL",
  eventKey = "ALL",
  search = "",
  limit = 100,
} = {}) {
  const data = await executeAdminGraphql(
    `query ListMsgDispatches {
      platformAuditLogs(where: { targetType: { eq: "MESSAGING_DISPATCH" } }, orderBy: [{ createdAt: DESC }], limit: 500) {
        id
        action
        targetId
        businessName
        reason
        result
        summary
        metadataJson
        createdAt
      }
    }`,
    {}
  );

  let rows = (data?.platformAuditLogs || []).map((row) => {
    const meta = parseJsonSafe(row.metadataJson, {});
    return {
      id: row.id,
      businessId: row.targetId || meta.businessId || null,
      businessName: row.businessName || null,
      channel: meta.channel || (row.action === "SMS_MESSAGE" ? "SMS" : "WHATSAPP"),
      eventKey: meta.eventKey || "UNKNOWN",
      status: row.result || meta.status || "UNKNOWN",
      recipientMasked: meta.recipientMasked || "",
      recipientName: meta.recipientName || "",
      provider: meta.provider || null,
      providerMessageId: meta.providerMessageId || null,
      attempts: Number(meta.attempts || 1),
      maxRetries: Number(meta.maxRetries || 3),
      nextRetryAt: meta.nextRetryAt || null,
      errorMessage: meta.errorMessage || null,
      latencyMs: meta.latencyMs || null,
      renderedBody: "",
      referenceType: meta.referenceType || null,
      referenceId: meta.referenceId || null,
      summary: row.summary,
      createdAt: row.createdAt,
      updatedAt: meta.updatedAt || row.createdAt,
      deliveredAt: meta.deliveredAt || null,
      readAt: meta.readAt || null,
    };
  });

  if (businessId) rows = rows.filter((r) => r.businessId === businessId);
  if (channel && channel !== "ALL") rows = rows.filter((r) => r.channel === channel.toUpperCase());
  if (status && status !== "ALL") rows = rows.filter((r) => r.status === status.toUpperCase());
  if (eventKey && eventKey !== "ALL") rows = rows.filter((r) => r.eventKey === eventKey.toUpperCase());
  const q = String(search || "").trim().toLowerCase();
  if (q) {
    rows = rows.filter((r) =>
      [r.summary, r.recipientMasked, r.recipientName, r.eventKey, r.providerMessageId, r.errorMessage, r.businessName]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }

  return rows.slice(0, Math.max(1, Math.min(500, Number(limit) || 100)));
}

export function computeDeliveryStats(logs = []) {
  const stats = {
    total: logs.length,
    sent: 0,
    delivered: 0,
    read: 0,
    failed: 0,
    retrying: 0,
    configRequired: 0,
    optedOut: 0,
    planRestricted: 0,
    whatsappCount: 0,
    smsCount: 0,
    byEvent: {},
  };

  for (const l of logs) {
    if (l.channel === "WHATSAPP") stats.whatsappCount += 1;
    else if (l.channel === "SMS") stats.smsCount += 1;

    if (l.status === "SENT") stats.sent += 1;
    else if (l.status === "DELIVERED") stats.delivered += 1;
    else if (l.status === "READ") stats.read += 1;
    else if (l.status === "FAILED") stats.failed += 1;
    else if (l.status === "RETRYING") stats.retrying += 1;
    else if (l.status === "CONFIG_REQUIRED") stats.configRequired += 1;
    else if (l.status === "OPTED_OUT") stats.optedOut += 1;
    else if (l.status === "PLAN_RESTRICTED") stats.planRestricted += 1;

    stats.byEvent[l.eventKey] = (stats.byEvent[l.eventKey] || 0) + 1;
  }

  const attempted = stats.sent + stats.delivered + stats.read + stats.failed;
  stats.deliveryRatePercent =
    attempted > 0 ? Math.round(((stats.sent + stats.delivered + stats.read) / attempted) * 100) : 0;

  return stats;
}

export async function retryMessageDispatch(session, dispatchId, { allowGlobal = false } = {}) {
  if (!isValidUuid(dispatchId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid dispatch ID." };
  }
  const data = await executeAdminGraphql(
    `query GetDispatchLog($id: UUID!) {
      platformAuditLog(id: $id) {
        id targetType targetId businessName reason result summary metadataJson
      }
    }`,
    { id: dispatchId }
  );
  const row = data?.platformAuditLog;
  if (!row || row.targetType !== DISPATCH_TARGET_TYPE) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Notification dispatch record not found." };
  }
  if (!allowGlobal && row.targetId !== session.business?.id) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Not authorized to retry this notification." };
  }

  const meta = parseJsonSafe(row.metadataJson, {});
  const decryptedRetry = meta.encryptedRetryPayload
    ? parseJsonSafe(decryptSecret(meta.encryptedRetryPayload), null)
    : null;
  const retryPhone = decryptedRetry?.recipientPhone || meta.recipientPhone || "";
  const retryBody = decryptedRetry?.renderedBody || meta.renderedBody || "";
  const retryDocUrl = decryptedRetry?.documentUrl ?? meta.documentUrl ?? null;
  const retryDocFilename = decryptedRetry?.documentFilename ?? meta.documentFilename ?? null;

  if (!retryPhone) {
    return {
      ok: false,
      status: 422,
      code: "RETRY_PAYLOAD_UNAVAILABLE",
      message: "Encrypted retry payload is unavailable for this dispatch.",
    };
  }

  const businessId = row.targetId || meta.businessId;
  const bizCfgBundle = await getBusinessMessagingConfig(businessId, { includeSecrets: true });
  const channel = meta.channel || "WHATSAPP";
  const nextAttempt = Number(meta.attempts || 1) + 1;

  let sendRes;
  if (channel === "WHATSAPP") {
    const waConfig = bizCfgBundle.effectiveProviders?.whatsapp || {};
    sendRes = await sendWhatsAppCloudMessage({
      config: waConfig,
      toPhone: retryPhone,
      textBody: retryBody,
      documentUrl: retryDocUrl,
      documentFilename: retryDocFilename,
      documentCaption: retryDocUrl ? retryBody : null,
    });
  } else {
    const smsConfig = bizCfgBundle.effectiveProviders?.sms || {};
    sendRes = await sendSmsMessage({
      config: smsConfig,
      toPhone: retryPhone,
      messageBody: retryBody,
    });
  }

  const finalStatus = sendRes.ok
    ? "SENT"
    : sendRes.status === "CONFIG_REQUIRED"
    ? "CONFIG_REQUIRED"
    : "FAILED";

  const {
    recipientPhone: _omitPhone,
    renderedBody: _omitBody,
    variables: _omitVars,
    documentUrl: _omitDocUrl,
    recipientName: _omitName,
    encryptedRetryPayload: _omitEnc,
    ...sanitizedMeta
  } = meta;

  const nextMeta = {
    ...sanitizedMeta,
    bodyRedacted: true,
    status: finalStatus,
    attempts: nextAttempt,
    provider: sendRes.provider || meta.provider,
    providerMessageId: sendRes.providerMessageId || meta.providerMessageId || null,
    errorMessage: sendRes.error || null,
    nextRetryAt: null,
    updatedAt: new Date().toISOString(),
    ...(sendRes.ok
      ? {}
      : meta.encryptedRetryPayload
      ? { encryptedRetryPayload: meta.encryptedRetryPayload }
      : {}),
  };

  await updateDispatchRecord({
    id: dispatchId,
    result: finalStatus,
    summary: sendRes.ok
      ? `Retry #${nextAttempt} succeeded via ${channel} to ${meta.recipientMasked || ""}`
      : `Retry #${nextAttempt} [${finalStatus}]: ${sendRes.error || "Failed"}`,
    metadata: nextMeta,
  });

  return { ok: Boolean(sendRes.ok), status: finalStatus, error: sendRes.error || null, attempts: nextAttempt };
}

export async function processRetryQueue({ businessId = null, limit = 20 } = {}) {
  const logs = await listDeliveryLogs({ businessId, status: "RETRYING", limit: 100 });
  const now = Date.now();
  const due = logs
    .filter((l) => !l.nextRetryAt || new Date(l.nextRetryAt).getTime() <= now)
    .slice(0, limit);

  let processed = 0;
  let succeeded = 0;
  let failed = 0;

  for (const item of due) {
    processed += 1;
    const res = await retryMessageDispatch({ business: { id: item.businessId } }, item.id, { allowGlobal: true });
    if (res.ok) succeeded += 1;
    else failed += 1;
  }

  return { processed, succeeded, failed };
}

const WHATSAPP_STATUS_RANK = {
  RETRYING: 0,
  CONFIG_REQUIRED: 0,
  SENT: 1,
  DELIVERED: 2,
  READ: 3,
};

const VALID_WHATSAPP_WEBHOOK_STATUSES = new Set(["SENT", "DELIVERED", "READ", "FAILED"]);

const providerMessageLocks = new Map();

async function withProviderMessageLock(providerMsgId, fn) {
  const key = String(providerMsgId || "");
  const prev = providerMessageLocks.get(key) || Promise.resolve();
  let release;
  const current = new Promise((resolve) => {
    release = resolve;
  });
  const chained = prev.then(() => current);
  providerMessageLocks.set(key, chained);
  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (providerMessageLocks.get(key) === chained) {
      providerMessageLocks.delete(key);
    }
  }
}

export function parseProviderTimestampMs(rawTimestamp) {
  if (rawTimestamp === undefined || rawTimestamp === null || rawTimestamp === "") {
    return null;
  }
  const num = Number(rawTimestamp);
  if (Number.isFinite(num) && num > 0) {
    // Meta Cloud API sends Unix epoch seconds; normalize to milliseconds.
    return num < 1e12 ? Math.round(num * 1000) : Math.round(num);
  }
  const parsed = Date.parse(String(rawTimestamp));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Enforces monotonic delivery status progression (SENT -> DELIVERED -> READ),
 * safe FAILED handling, duplicate suppression, and provider timestamp ordering.
 */
export function evaluateWhatsAppStatusTransition({
  currentStatus,
  currentProviderTimestampMs = null,
  nextStatus,
  nextProviderTimestampMs = null,
}) {
  const cur = String(currentStatus || "").toUpperCase();
  const nxt = String(nextStatus || "").toUpperCase();

  if (!VALID_WHATSAPP_WEBHOOK_STATUSES.has(nxt)) {
    return { apply: false, reason: "UNKNOWN_STATUS" };
  }

  if (
    nextProviderTimestampMs != null &&
    currentProviderTimestampMs != null &&
    nextProviderTimestampMs < currentProviderTimestampMs
  ) {
    return { apply: false, reason: "STALE_TIMESTAMP" };
  }

  if (cur === nxt) {
    return { apply: false, reason: "DUPLICATE_STATUS" };
  }

  if (nxt === "FAILED") {
    if (cur === "DELIVERED" || cur === "READ") {
      return { apply: false, reason: "CANNOT_DOWNGRADE_SUCCESS" };
    }
    return { apply: true, reason: "ALLOWED_FAILURE" };
  }

  if (cur === "FAILED") {
    if (
      (nxt === "DELIVERED" || nxt === "READ") &&
      nextProviderTimestampMs != null &&
      currentProviderTimestampMs != null &&
      nextProviderTimestampMs > currentProviderTimestampMs
    ) {
      return { apply: true, reason: "NEWER_SUCCESS_AFTER_FAILURE" };
    }
    return { apply: false, reason: "CANNOT_OVERWRITE_FAILURE" };
  }

  const curRank = WHATSAPP_STATUS_RANK[cur] ?? 0;
  const nxtRank = WHATSAPP_STATUS_RANK[nxt] ?? 0;
  if (nxtRank > curRank) {
    return { apply: true, reason: "MONOTONIC_PROGRESSION" };
  }

  return { apply: false, reason: "OUT_OF_ORDER" };
}

/**
 * Processes Meta WhatsApp webhook events (delivery statuses & template approval updates).
 */
export async function processWhatsAppWebhookPayload(
  payload,
  { graphqlExec = executeAdminGraphql } = {}
) {
  const entries = Array.isArray(payload?.entry) ? payload.entry : [];
  let statusUpdates = 0;
  let skippedOutOfOrder = 0;
  let templateUpdates = 0;

  for (const entry of entries) {
    const changes = Array.isArray(entry?.changes) ? entry.changes : [];
    for (const change of changes) {
      const value = change?.value || {};
      const statuses = Array.isArray(value?.statuses) ? value.statuses : [];

      for (const st of statuses) {
        const providerMsgId = st?.id;
        const rawStatus = String(st?.status || "").toUpperCase();
        if (!providerMsgId || !VALID_WHATSAPP_WEBHOOK_STATUSES.has(rawStatus)) continue;

        const nextProviderTimestampMs = parseProviderTimestampMs(st?.timestamp);

        await withProviderMessageLock(providerMsgId, async () => {
          const data = await graphqlExec(
            `query FindDispatchForWebhook {
              platformAuditLogs(where: { targetType: { eq: "MESSAGING_DISPATCH" } }, orderBy: [{ createdAt: DESC }], limit: 250) {
                id result metadataJson summary
              }
            }`,
            {}
          );
          const target = (data?.platformAuditLogs || []).find((row) => {
            const m = parseJsonSafe(row.metadataJson, {});
            return m.providerMessageId === providerMsgId;
          });
          if (!target) return;

          const meta = parseJsonSafe(target.metadataJson, {});
          const currentStatus = target.result || meta.status || "SENT";
          const currentProviderTimestampMs =
            typeof meta.lastProviderTimestampMs === "number"
              ? meta.lastProviderTimestampMs
              : null;

          const decision = evaluateWhatsAppStatusTransition({
            currentStatus,
            currentProviderTimestampMs,
            nextStatus: rawStatus,
            nextProviderTimestampMs,
          });

          if (!decision.apply) {
            skippedOutOfOrder += 1;
            return;
          }

          const nowIso = new Date().toISOString();
          const eventIso = nextProviderTimestampMs
            ? new Date(nextProviderTimestampMs).toISOString()
            : nowIso;
          const nextMeta = {
            ...meta,
            status: rawStatus,
            updatedAt: nowIso,
            ...(nextProviderTimestampMs != null
              ? { lastProviderTimestampMs: nextProviderTimestampMs }
              : {}),
            ...(rawStatus === "DELIVERED"
              ? { deliveredAt: meta.deliveredAt || eventIso }
              : {}),
            ...(rawStatus === "READ" ? { readAt: meta.readAt || eventIso } : {}),
            ...(rawStatus === "FAILED"
              ? {
                  errorMessage:
                    st?.errors?.[0]?.title ||
                    st?.errors?.[0]?.message ||
                    "WhatsApp delivery failed",
                }
              : {}),
          };

          await graphqlExec(
            `mutation UpdateMsgDispatch($id: UUID!, $result: String!, $summary: String!, $metadataJson: String!) {
              platformAuditLog_update(
                id: $id
                data: {
                  result: $result
                  summary: $summary
                  metadataJson: $metadataJson
                }
              )
            }`,
            {
              id: target.id,
              result: String(rawStatus).slice(0, 20),
              summary: `${meta.eventKey || "WHATSAPP"} status updated to ${rawStatus}`.slice(0, 255),
              metadataJson: JSON.stringify(nextMeta),
            }
          );
          statusUpdates += 1;
        });
      }

      if (change?.field === "message_template_status_update" && value?.message_template_name) {
        const tplName = String(value.message_template_name).toLowerCase();
        const eventStatus = String(value.event || "PENDING").toUpperCase();
        const data = await graphqlExec(
          `query FindWaTpls { notificationTemplates(where: { channel: { eq: "WHATSAPP" } }) { id variablesJson } }`,
          {}
        );
        for (const tpl of data?.notificationTemplates || []) {
          const meta = parseJsonSafe(tpl.variablesJson, {});
          if (String(meta.metaTemplateName || "").toLowerCase() === tplName) {
            await graphqlExec(
              `mutation UpdateTplApproval($id: UUID!, $json: String!, $updatedAt: Timestamp!) {
                notificationTemplate_update(id: $id, data: { variablesJson: $json, updatedAt: $updatedAt })
              }`,
              {
                id: tpl.id,
                json: JSON.stringify({
                  ...meta,
                  approvalStatus: ["APPROVED", "PENDING", "REJECTED", "PAUSED"].includes(eventStatus)
                    ? eventStatus
                    : "PENDING",
                  rejectionReason: value.reason || null,
                }),
                updatedAt: new Date().toISOString(),
              }
            );
            templateUpdates += 1;
          }
        }
      }
    }
  }

  return { ok: true, statusUpdates, skippedOutOfOrder, templateUpdates };
}

export async function getBusinessMessagingOverview(businessId) {
  const [configBundle, tplData, logs, waHealth] = await Promise.all([
    getBusinessMessagingConfig(businessId, { includeSecrets: false }),
    listMessagingTemplates({ businessId, includeGlobal: true }),
    listDeliveryLogs({ businessId, limit: 150 }),
    getBusinessMessagingConfig(businessId, { includeSecrets: true }).then((b) =>
      checkWhatsAppProviderHealth(b.effectiveProviders?.whatsapp || {})
    ),
  ]);
  const [waEntitlement, smsEntitlement] = await Promise.all([
    checkBusinessMessagingEntitlement(businessId, "WHATSAPP"),
    checkBusinessMessagingEntitlement(businessId, "SMS"),
  ]);
  return {
    config: configBundle.config,
    status: configBundle.status,
    entitlements: {
      WHATSAPP: waEntitlement,
      SMS: smsEntitlement,
    },
    providerHealth: {
      whatsapp: waHealth,
      sms: checkSmsProviderHealth(
        (await getBusinessMessagingConfig(businessId, { includeSecrets: true })).effectiveProviders?.sms || {}
      ),
    },
    events: MESSAGING_EVENTS,
    templates: tplData.templates,
    templateDefaults: tplData.defaults,
    logs,
    stats: computeDeliveryStats(logs),
  };
}

export async function getSuperAdminMessagingOverview() {
  const [globalCfg, globalSecrets, tplData, logs, bizData] = await Promise.all([
    getGlobalMessagingConfig({ includeSecrets: false }),
    getGlobalMessagingConfig({ includeSecrets: true }),
    listMessagingTemplates({ businessId: null, includeGlobal: true }),
    listDeliveryLogs({ limit: 300 }),
    executeAdminGraphql(
      `query GetBusinessesForMsgOverview {
        businesses(limit: 500, orderBy: [{ createdAt: DESC }]) { id name slug status isActive }
        businessSubscriptions(limit: 500, orderBy: [{ createdAt: DESC }]) { businessId planCode status createdAt }
        platformConfigs(where: { category: { eq: "MESSAGING_BIZ" } }, limit: 500) { configKey updatedAt valueJson }
      }`,
      {}
    ),
  ]);

  const [waHealth, smsHealth] = await Promise.all([
    checkWhatsAppProviderHealth(globalSecrets.config.whatsapp),
    Promise.resolve(checkSmsProviderHealth(globalSecrets.config.sms)),
  ]);

  const bizCfgMap = new Map();
  for (const row of bizData?.platformConfigs || []) {
    const id = String(row.configKey || "").replace("MESSAGING_BIZ_CONFIG:", "");
    bizCfgMap.set(id, parseJsonSafe(row.valueJson, {}));
  }

  const latestSubMap = new Map();
  for (const s of [...(bizData?.businessSubscriptions || [])].sort((a, b) =>
    String(b.createdAt).localeCompare(String(a.createdAt))
  )) {
    if (!latestSubMap.has(s.businessId)) latestSubMap.set(s.businessId, s);
  }

  const logsByBiz = new Map();
  for (const l of logs) {
    if (!l.businessId) continue;
    if (!logsByBiz.has(l.businessId)) logsByBiz.set(l.businessId, []);
    logsByBiz.get(l.businessId).push(l);
  }

  const businessStatuses = (bizData?.businesses || [])
    .filter((b) => b.status !== "ARCHIVED")
    .map((b) => {
      const cfg = bizCfgMap.get(b.id) || {};
      const bizLogs = logsByBiz.get(b.id) || [];
      const bStats = computeDeliveryStats(bizLogs);
      const sub = latestSubMap.get(b.id);
      return {
        businessId: b.id,
        businessName: b.name,
        planCode: sub?.planCode || "FREE",
        whatsappEnabled: Boolean(cfg.whatsapp?.enabled),
        smsEnabled: Boolean(cfg.sms?.enabled),
        whatsappMode: cfg.whatsapp?.useGlobalCredentials === false ? "CUSTOM" : "GLOBAL",
        smsMode: cfg.sms?.useGlobalCredentials === false ? "CUSTOM" : "GLOBAL",
        totalMessages: bStats.total,
        sentOrDelivered: bStats.sent + bStats.delivered + bStats.read,
        failed: bStats.failed,
        configRequired: bStats.configRequired,
      };
    });

  const waTemplates = tplData.templates.filter((t) => t.channel === "WHATSAPP");
  const templateApprovalSummary = {
    total: waTemplates.length,
    approved: waTemplates.filter((t) => t.approvalStatus === "APPROVED").length,
    pending: waTemplates.filter((t) => t.approvalStatus === "PENDING").length,
    rejected: waTemplates.filter((t) => t.approvalStatus === "REJECTED").length,
    notSubmitted: waTemplates.filter((t) => t.approvalStatus === "NOT_SUBMITTED").length,
  };

  return {
    globalConfig: globalCfg.config,
    globalStatus: globalCfg.status,
    providerHealth: {
      whatsapp: waHealth,
      sms: smsHealth,
    },
    stats: computeDeliveryStats(logs),
    businessStatuses,
    templates: tplData.templates,
    templateApprovalSummary,
    recentLogs: logs.slice(0, 80),
  };
}

// ---------------------------------------------------------------------------
// Module-Specific Notification Helpers
// ---------------------------------------------------------------------------

export async function sendDailySalesSummary(businessId, { branchId = null, actorUserId = null, dateKey = null } = {}) {
  const targetDate = dateKey || new Date().toISOString().slice(0, 10);
  const [bizBundle, salesData] = await Promise.all([
    getBusinessMessagingConfig(businessId, { includeSecrets: false }),
    executeAdminGraphql(
      `query GetSalesForDailySummary($businessId: UUID!) {
        business(id: $businessId) { id name phone }
        saleOrders(where: { businessId: { eq: $businessId } }) {
          id branchId status totalAmount paidAmount soldAt createdAt
        }
      }`,
      { businessId }
    ),
  ]);

  const biz = salesData?.business;
  const sales = (salesData?.saleOrders || []).filter((s) => {
    if (s.status === "CANCELLED") return false;
    if (branchId && s.branchId !== branchId) return false;
    const d = String(s.soldAt || s.createdAt || "").slice(0, 10);
    return d === targetDate;
  });

  const totalOrders = sales.length;
  const totalRevenue = sales.reduce((sum, s) => sum + Number(s.totalAmount || 0), 0);
  const totalPaid = sales.reduce((sum, s) => sum + Number(s.paidAmount || 0), 0);
  const pendingAmount = Math.max(0, totalRevenue - totalPaid);

  const phones =
    (bizBundle.config.preferences?.dailySummaryPhones || []).length > 0
      ? bizBundle.config.preferences.dailySummaryPhones
      : biz?.phone
      ? [biz.phone]
      : [];

  if (phones.length === 0) {
    return { ok: false, status: 422, message: "Configure at least one recipient phone number for Daily Sales Summary." };
  }

  const allResults = [];
  for (const phone of phones) {
    const out = await dispatchNotificationEvent({
      businessId,
      branchId,
      businessName: biz?.name || null,
      eventKey: "DAILY_SALES_SUMMARY",
      recipientPhone: phone,
      recipientName: biz?.name || "Owner",
      variables: {
        dateKey: targetDate,
        totalOrders: String(totalOrders),
        totalRevenue: `₹${totalRevenue.toFixed(2)}`,
        totalPaid: `₹${totalPaid.toFixed(2)}`,
        pendingAmount: `₹${pendingAmount.toFixed(2)}`,
      },
      referenceType: "DAILY_SUMMARY",
      idempotencyKey: `daily:${businessId}:${branchId || "ALL"}:${targetDate}:${phone.slice(-6)}`,
      actorUserId,
    });
    allResults.push(...out.results);
  }

  return {
    ok: true,
    summary: { dateKey: targetDate, totalOrders, totalRevenue, totalPaid, pendingAmount },
    results: allResults,
  };
}

export async function sendCreditPaymentReminder(session, { customerId, dueAmount, dueDate = "At earliest convenience", note = "" }) {
  const businessId = session.business?.id;
  if (!isValidUuid(customerId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Valid customerId is required." };
  }
  const amountNum = Number(dueAmount);
  if (!Number.isFinite(amountNum) || amountNum <= 0) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Enter a positive due amount." };
  }
  const data = await executeAdminGraphql(
    `query GetCustomerForCreditReminder($id: UUID!) {
      customer(id: $id) { id businessId fullName phone communicationPreferencesJson }
    }`,
    { id: customerId }
  );
  const customer = data?.customer;
  if (!customer || customer.businessId !== businessId) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Customer not found in this business." };
  }
  const out = await dispatchNotificationEvent({
    businessId,
    businessName: session.business?.name || null,
    eventKey: "CREDIT_PAYMENT_REMINDER",
    recipientPhone: customer.phone,
    recipientName: customer.fullName,
    customerId: customer.id,
    customerConsentJson: customer.communicationPreferencesJson,
    variables: {
      dueAmount: `₹${amountNum.toFixed(2)}`,
      dueDate: String(dueDate || "At earliest convenience").slice(0, 60),
      note: String(note || "").slice(0, 200),
    },
    referenceType: "CUSTOMER_CREDIT",
    referenceId: customer.id,
    actorUserId: session.user.id,
  });
  return { ok: true, ...out };
}

export async function sendReservationExpiryReminders(businessId, { actorUserId = null } = {}) {
  const bizBundle = await getBusinessMessagingConfig(businessId, { includeSecrets: false });
  const leadHours = Number(bizBundle.config.preferences?.reservationExpiryLeadHours || 6);
  const nowMs = Date.now();
  const horizonMs = nowMs + leadHours * 3600_000;

  const data = await executeAdminGraphql(
    `query GetExpiringReservations($businessId: UUID!) {
      inventoryReservations(where: { businessId: { eq: $businessId }, status: { eq: "ACTIVE" } }) {
        id branchId saleOrderId quantity expiresAt
        saleOrder { id saleNumber customerId customerName customerPhone }
      }
    }`,
    { businessId }
  );

  const due = (data?.inventoryReservations || []).filter((r) => {
    if (!r.expiresAt || !r.saleOrder?.customerPhone) return false;
    const expMs = new Date(r.expiresAt).getTime();
    return Number.isFinite(expMs) && expMs > nowMs && expMs <= horizonMs;
  });

  const sent = [];
  for (const resv of due) {
    const out = await dispatchNotificationEvent({
      businessId,
      branchId: resv.branchId,
      eventKey: "RESERVATION_EXPIRY_REMINDER",
      recipientPhone: resv.saleOrder.customerPhone,
      recipientName: resv.saleOrder.customerName || "Customer",
      customerId: resv.saleOrder.customerId || null,
      variables: {
        orderNumber: resv.saleOrder.saleNumber || "Order",
        expiresAt: new Date(resv.expiresAt).toLocaleString("en-IN"),
      },
      referenceType: "INVENTORY_RESERVATION",
      referenceId: resv.id,
      idempotencyKey: `resv-exp:${resv.id}`,
      actorUserId,
    });
    sent.push({ reservationId: resv.id, results: out.results });
  }

  return { ok: true, checkedCount: (data?.inventoryReservations || []).length, triggeredCount: sent.length, items: sent };
}
