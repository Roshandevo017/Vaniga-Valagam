/**
 * Central Cron Job Registry for Vaniga Valagam.
 * Jobs are registered here (or via registerJob in tests/Phase 2B).
 */

export const JOB_CATEGORIES = {
  BUSINESS_OWNER: "BUSINESS_OWNER",
  CUSTOMER: "CUSTOMER",
  PLATFORM: "PLATFORM",
};

const registry = new Map();

export function registerJob(definition) {
  if (!definition?.key) {
    throw new Error("Cron job definition must include a unique `key`.");
  }
  const normalized = {
    key: String(definition.key).trim(),
    category: definition.category || JOB_CATEGORIES.PLATFORM,
    description: definition.description || "",
    schedule: definition.schedule || null,
    frequencyMinutes: Number(definition.frequencyMinutes) || 60,
    timezone: definition.timezone || "Asia/Kolkata",
    timeoutMs: Number(definition.timeoutMs) || 60_000,
    defaultBatchSize: Number(definition.defaultBatchSize) || 20,
    retryPolicy: definition.retryPolicy || { maxRetries: 1, backoffMs: 30_000 },
    idempotencyStrategy: definition.idempotencyStrategy || "LOCK_AND_DOMAIN_KEY",
    executionLimits: definition.executionLimits || { maxItemsPerRun: 100 },
    notificationPolicy: definition.notificationPolicy || { channel: "NONE", respectsPreferences: true },
    dryRunSupported: definition.dryRunSupported !== false,
    enabled: definition.enabled !== false,
    handler: definition.handler,
  };
  if (typeof normalized.handler !== "function") {
    throw new Error(`Cron job "${normalized.key}" must provide a handler function.`);
  }
  registry.set(normalized.key, normalized);
  return normalized;
}

export function getJob(jobKey) {
  return registry.get(String(jobKey || "").trim()) || null;
}

export function listJobs() {
  return Array.from(registry.values()).map(({ handler: _h, ...meta }) => meta);
}

export function clearRegistryForTesting() {
  registry.clear();
}
