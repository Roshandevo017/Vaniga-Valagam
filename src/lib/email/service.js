import { EMAIL_PROVIDERS, getEmailConfig } from "./config.js";
import { sendViaBrevo } from "./providers/brevo.js";
import { renderEmailTemplate } from "./templates.js";

const M_INSERT_EMAIL_AUDIT = `
  mutation InsertEmailAudit(
    $actorUserId: UUID
    $action: String!
    $targetType: String!
    $targetId: UUID
    $summary: String!
    $metadataJson: String
  ) {
    platformAuditLog_insert(
      data: {
        actorUserId: $actorUserId
        action: $action
        targetType: $targetType
        targetId: $targetId
        summary: $summary
        metadataJson: $metadataJson
      }
    )
  }
`;

const globalForEmail = globalThis;
if (!globalForEmail.__vvEmailDedupMap) {
  globalForEmail.__vvEmailDedupMap = new Map();
}
if (!globalForEmail.__vvEmailLogs) {
  globalForEmail.__vvEmailLogs = [];
}

const DEFAULT_DEDUPE_TTL_MS = 10 * 60 * 1000;
const MAX_EMAIL_LOGS = 100;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function recordEmailLog(entry) {
  const logs = globalForEmail.__vvEmailLogs;
  logs.unshift({
    id: `eml_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  });
  if (logs.length > MAX_EMAIL_LOGS) {
    logs.length = MAX_EMAIL_LOGS;
  }
}

export function getEmailLogs(limit = 30) {
  return globalForEmail.__vvEmailLogs.slice(0, Math.max(1, Number(limit) || 30));
}

export function getLastEmailError() {
  const latestFailure = globalForEmail.__vvEmailLogs.find(
    (entry) => entry?.status === "FAILED" && entry?.error
  );
  return latestFailure?.error || null;
}

export function clearEmailDedupeCache() {
  globalForEmail.__vvEmailDedupMap.clear();
}

function isDuplicateSend(dedupeKey) {
  if (!dedupeKey) return false;
  const store = globalForEmail.__vvEmailDedupMap;
  const now = Date.now();
  const expiresAt = store.get(dedupeKey);
  if (expiresAt && expiresAt > now) {
    return true;
  }
  if (expiresAt) {
    store.delete(dedupeKey);
  }
  return false;
}

function markDedupeSent(dedupeKey, ttlMs = DEFAULT_DEDUPE_TTL_MS) {
  if (!dedupeKey) return;
  const store = globalForEmail.__vvEmailDedupMap;
  if (store.size >= 1000) {
    const oldest = store.keys().next().value;
    if (oldest !== undefined) store.delete(oldest);
  }
  store.set(dedupeKey, Date.now() + Math.max(1000, ttlMs));
}

async function persistAuditEntry({ actorUserId, businessId, action, summary, metadata }) {
  try {
    const { executeAdminGraphql } = await import("../firebase/dataconnectAdmin.js");
    await executeAdminGraphql(M_INSERT_EMAIL_AUDIT, {
      actorUserId: actorUserId || null,
      action,
      targetType: "EMAIL",
      targetId: businessId || null,
      summary: String(summary || "").slice(0, 250),
      metadataJson: JSON.stringify(metadata || {}),
    });
  } catch {
    // Non-blocking: email delivery/tests must not crash if audit log DB write is unavailable
  }
}

/**
 * Centralized server-side transactional email sender.
 * Supports template rendering, duplicate-send prevention, retries, and audit logging.
 */
export async function sendTransactionalEmail({
  toEmail,
  toName = "",
  template,
  variables = {},
  subject,
  text,
  html,
  category,
  dedupeKey,
  dedupeTtlMs = DEFAULT_DEDUPE_TTL_MS,
  maxRetries = 2,
  businessId = null,
  actorUserId = null,
  skipAudit = false,
}) {
  const recipient = String(toEmail || "").trim();
  if (!recipient || !recipient.includes("@")) {
    const errMsg = "Valid recipient email address is required.";
    recordEmailLog({
      status: "FAILED",
      provider: "none",
      toEmail: recipient,
      template: template || "custom",
      error: errMsg,
    });
    return { ok: false, skipped: false, error: errMsg, attempts: 0 };
  }

  if (isDuplicateSend(dedupeKey)) {
    recordEmailLog({
      status: "SKIPPED_DUPLICATE",
      provider: "dedupe",
      toEmail: recipient,
      template: template || "custom",
      dedupeKey,
    });
    return {
      ok: true,
      skipped: true,
      duplicate: true,
      dedupeKey,
      attempts: 0,
    };
  }

  let resolvedSubject = subject;
  let resolvedText = text;
  let resolvedHtml = html;
  let resolvedCategory = category || template || "transactional";

  if (template) {
    const rendered = renderEmailTemplate(template, variables);
    resolvedSubject = resolvedSubject || rendered.subject;
    resolvedText = resolvedText || rendered.text;
    resolvedHtml = resolvedHtml || rendered.html;
    resolvedCategory = category || rendered.category;
  }

  const config = getEmailConfig();
  if (config.provider === EMAIL_PROVIDERS.DISABLED) {
    recordEmailLog({
      status: "SKIPPED_DISABLED",
      provider: config.provider,
      toEmail: recipient,
      template: template || "custom",
    });
    return {
      ok: false,
      skipped: true,
      provider: config.provider,
      error: "Email delivery is disabled.",
      attempts: 0,
    };
  }

  const totalAttempts = Math.max(1, Math.min(4, Number(maxRetries) + 1));
  let lastResult = null;
  let attemptsUsed = 0;

  for (let attempt = 1; attempt <= totalAttempts; attempt += 1) {
    attemptsUsed = attempt;
    if (config.provider === EMAIL_PROVIDERS.BREVO) {
      lastResult = await sendViaBrevo({
        config,
        toEmail: recipient,
        toName,
        subject: resolvedSubject,
        text: resolvedText,
        html: resolvedHtml,
        category: resolvedCategory,
      });
    } else {
      lastResult = {
        ok: false,
        provider: config.provider,
        retryable: false,
        deliveryStatus: "FAILED",
        error: `Unsupported email provider: ${config.provider}`,
      };
    }

    if (lastResult.ok || !lastResult.retryable || attempt >= totalAttempts) {
      break;
    }

    const backoffMs = 600 * Math.pow(2, attempt - 1);
    await sleep(backoffMs);
  }

  const deliveryStatus = lastResult?.ok
    ? lastResult.deliveryStatus || "ACCEPTED"
    : "FAILED";

  if (lastResult?.ok) {
    markDedupeSent(dedupeKey, dedupeTtlMs);
    recordEmailLog({
      status: deliveryStatus,
      provider: lastResult.provider,
      sandbox: false,
      toEmail: recipient,
      template: template || "custom",
      subject: resolvedSubject,
      messageId: lastResult.messageId,
      attempts: attemptsUsed,
    });
    if (!skipAudit) {
      await persistAuditEntry({
        actorUserId,
        businessId,
        action: `EMAIL_${deliveryStatus}_${String(lastResult.provider || "BREVO").toUpperCase()}`,
        summary: `Accepted ${template || "custom"} email to ${recipient} via ${lastResult.provider}`,
        metadata: {
          template: template || "custom",
          provider: lastResult.provider,
          sandbox: false,
          deliveryStatus,
          messageId: lastResult.messageId,
          attempts: attemptsUsed,
        },
      });
    }
    return {
      ok: true,
      skipped: false,
      provider: lastResult.provider,
      sandbox: false,
      deliveryStatus,
      messageId: lastResult.messageId,
      attempts: attemptsUsed,
    };
  }

  const errorMessage = lastResult?.error || "Failed to send email.";
  recordEmailLog({
    status: "FAILED",
    provider: lastResult?.provider || config.provider,
    sandbox: false,
    toEmail: recipient,
    template: template || "custom",
    subject: resolvedSubject,
    error: errorMessage,
    attempts: attemptsUsed,
  });
  if (!skipAudit) {
    await persistAuditEntry({
      actorUserId,
      businessId,
      action: `EMAIL_FAILED_${String(lastResult?.provider || config.provider || "BREVO").toUpperCase()}`,
      summary: `Failed ${template || "custom"} email to ${recipient}: ${errorMessage}`,
      metadata: {
        template: template || "custom",
        provider: lastResult?.provider || config.provider,
        sandbox: false,
        deliveryStatus: "FAILED",
        attempts: attemptsUsed,
        error: errorMessage,
      },
    });
  }

  return {
    ok: false,
    skipped: false,
    provider: lastResult?.provider || config.provider,
    sandbox: false,
    deliveryStatus: "FAILED",
    error: errorMessage,
    statusCode: lastResult?.statusCode || 500,
    attempts: attemptsUsed,
  };
}
