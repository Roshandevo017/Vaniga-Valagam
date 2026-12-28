import crypto from "node:crypto";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";

const WEBHOOK_CATEGORY = "WEBHOOK_IDEMPOTENCY";
const PROCESSING_LEASE_MS = 2 * 60 * 1000;

export function buildWebhookConfigKey(eventKey) {
  const hash = crypto
    .createHash("sha256")
    .update(String(eventKey || ""))
    .digest("hex");
  return `RZP_WH:${hash}`;
}

function isUniqueConstraintError(err) {
  const msg = String(err?.message || err || "").toLowerCase();
  return (
    msg.includes("unique") ||
    msg.includes("duplicate") ||
    msg.includes("already exists") ||
    msg.includes("constraint") ||
    msg.includes("23505") ||
    msg.includes("violates")
  );
}

async function getWebhookRecordByConfigKey(configKey) {
  const data = await executeAdminGraphql(
    `query GetWebhookIdempotency($configKey: String!) {
      platformConfigs(where: { configKey: { eq: $configKey } }, limit: 1) {
        id
        configKey
        valueJson
        version
      }
    }`,
    { configKey }
  );
  const row = data?.platformConfigs?.[0] || null;
  if (!row) return null;
  let parsed = {};
  try {
    parsed = JSON.parse(row.valueJson || "{}");
  } catch {
    parsed = {};
  }
  return { id: row.id, configKey: row.configKey, version: row.version || 1, value: parsed };
}

/**
 * Atomically claims a Razorpay webhook event key in Cloud PostgreSQL using
 * the UNIQUE constraint on platform_configs.config_key.
 * Supports safe retry recovery if a previous attempt failed or its lease expired.
 */
export async function claimWebhookEvent({
  eventKey,
  eventName = "",
  orderId = null,
  paymentId = null,
  provider = null,
}) {
  if (!eventKey) {
    return { claimed: false, duplicate: false, status: "INVALID_KEY" };
  }

  const configKey = buildWebhookConfigKey(eventKey);
  const nowMs = Date.now();
  const payload = {
    eventKey: String(eventKey).slice(0, 160),
    eventName: String(eventName || "").slice(0, 60),
    orderId: orderId ? String(orderId).slice(0, 80) : null,
    paymentId: paymentId ? String(paymentId).slice(0, 80) : null,
    provider: provider ? String(provider).slice(0, 40) : null,
    status: "PROCESSING",
    claimedAt: new Date(nowMs).toISOString(),
    leaseUntilMs: nowMs + PROCESSING_LEASE_MS,
  };

  try {
    await executeAdminGraphql(
      `mutation ClaimWebhookEvent($configKey: String!, $category: String!, $valueJson: String!) {
        platformConfig_insert(
          data: {
            configKey: $configKey
            category: $category
            valueJson: $valueJson
            version: 1
          }
        )
      }`,
      {
        configKey,
        category: WEBHOOK_CATEGORY,
        valueJson: JSON.stringify(payload),
      }
    );
    return { claimed: true, duplicate: false, configKey, status: "PROCESSING" };
  } catch (err) {
    if (!isUniqueConstraintError(err)) {
      throw err;
    }
  }

  const existing = await getWebhookRecordByConfigKey(configKey);
  if (!existing) {
    return { claimed: false, duplicate: true, configKey, status: "CONCURRENT_CLAIM" };
  }

  const st = String(existing.value?.status || "").toUpperCase();
  const leaseUntilMs = Number(existing.value?.leaseUntilMs || 0);

  if (st === "PROCESSED") {
    return { claimed: false, duplicate: true, configKey, status: "PROCESSED" };
  }
  if (st === "PROCESSING" && Number.isFinite(leaseUntilMs) && nowMs < leaseUntilMs) {
    return { claimed: false, duplicate: true, configKey, status: "IN_PROGRESS" };
  }

  // Reclaim failed or lease-expired event atomically using version check
  const nextVersion = Number(existing.version || 1) + 1;
  const reclaimed = await executeAdminGraphql(
    `mutation ReclaimWebhookEvent(
      $id: UUID!
      $expectedVersion: Int!
      $valueJson: String!
      $nextVersion: Int!
      $updatedAt: Timestamp!
    ) {
      platformConfig_updateMany(
        where: { id: { eq: $id }, version: { eq: $expectedVersion } }
        data: { valueJson: $valueJson, version: $nextVersion, updatedAt: $updatedAt }
      )
    }`,
    {
      id: existing.id,
      expectedVersion: existing.version || 1,
      valueJson: JSON.stringify(payload),
      nextVersion,
      updatedAt: new Date(nowMs).toISOString(),
    }
  );

  if (Number(reclaimed?.platformConfig_updateMany ?? 0) === 1) {
    return { claimed: true, duplicate: false, recovered: true, configKey, status: "PROCESSING" };
  }

  return { claimed: false, duplicate: true, configKey, status: "CONCURRENT_RECLAIM" };
}

export async function completeWebhookEvent({
  eventKey,
  eventName = "",
  orderId = null,
  paymentId = null,
  provider = null,
  outcome = "PROCESSED",
}) {
  if (!eventKey) return false;
  const configKey = buildWebhookConfigKey(eventKey);
  const existing = await getWebhookRecordByConfigKey(configKey);
  const value = {
    ...(existing?.value || {}),
    eventKey: String(eventKey).slice(0, 160),
    eventName: String(eventName || existing?.value?.eventName || "").slice(0, 60),
    orderId: orderId ? String(orderId).slice(0, 80) : existing?.value?.orderId || null,
    paymentId: paymentId ? String(paymentId).slice(0, 80) : existing?.value?.paymentId || null,
    provider: provider ? String(provider).slice(0, 40) : existing?.value?.provider || null,
    status: "PROCESSED",
    outcome: String(outcome || "PROCESSED").slice(0, 60),
    processedAt: new Date().toISOString(),
  };

  if (!existing) {
    await executeAdminGraphql(
      `mutation InsertProcessedWebhook($configKey: String!, $category: String!, $valueJson: String!) {
        platformConfig_insert(data: { configKey: $configKey, category: $category, valueJson: $valueJson, version: 1 })
      }`,
      { configKey, category: WEBHOOK_CATEGORY, valueJson: JSON.stringify(value) }
    );
    return true;
  }

  await executeAdminGraphql(
    `mutation CompleteWebhookEvent($id: UUID!, $valueJson: String!, $version: Int!, $updatedAt: Timestamp!) {
      platformConfig_update(id: $id, data: { valueJson: $valueJson, version: $version, updatedAt: $updatedAt })
    }`,
    {
      id: existing.id,
      valueJson: JSON.stringify(value),
      version: Number(existing.version || 1) + 1,
      updatedAt: new Date().toISOString(),
    }
  );
  return true;
}

export async function failWebhookEvent({ eventKey, error = "PROCESSING_ERROR" }) {
  if (!eventKey) return false;
  const configKey = buildWebhookConfigKey(eventKey);
  const existing = await getWebhookRecordByConfigKey(configKey);
  if (!existing) return false;
  const value = {
    ...existing.value,
    status: "FAILED",
    error: String(error || "PROCESSING_ERROR").slice(0, 200),
    failedAt: new Date().toISOString(),
  };
  await executeAdminGraphql(
    `mutation FailWebhookEvent($id: UUID!, $valueJson: String!, $version: Int!, $updatedAt: Timestamp!) {
      platformConfig_update(id: $id, data: { valueJson: $valueJson, version: $version, updatedAt: $updatedAt })
    }`,
    {
      id: existing.id,
      valueJson: JSON.stringify(value),
      version: Number(existing.version || 1) + 1,
      updatedAt: new Date().toISOString(),
    }
  );
  return true;
}

export async function hasProcessedWebhookEvent(eventKey) {
  if (!eventKey) return false;
  const rec = await getWebhookRecordByConfigKey(buildWebhookConfigKey(eventKey));
  return String(rec?.value?.status || "").toUpperCase() === "PROCESSED";
}

export async function markWebhookEventProcessed(params) {
  return completeWebhookEvent(params);
}
