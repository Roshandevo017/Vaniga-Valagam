import {
  getPlatformConfigRecord,
  upsertPlatformConfigRecord,
} from "@/lib/admin/platformConfigStore";

const WEBHOOK_CONFIG_KEY = "RAZORPAY_WEBHOOK_EVENTS";
const MAX_STORED_EVENTS = 500;

/**
 * Checks whether a Razorpay webhook event key has already been processed.
 * Uses the existing PlatformConfig table so no breaking schema migration is needed.
 */
export async function hasProcessedWebhookEvent(eventKey) {
  if (!eventKey) return false;
  const record = await getPlatformConfigRecord(WEBHOOK_CONFIG_KEY, { events: [] });
  const events = Array.isArray(record.value?.events) ? record.value.events : [];
  return events.some((entry) => entry.key === eventKey);
}

/**
 * Marks a Razorpay webhook event key as processed in bounded idempotency storage.
 */
export async function markWebhookEventProcessed({
  eventKey,
  eventName,
  orderId = null,
  paymentId = null,
  provider = null,
  outcome = "PROCESSED",
}) {
  if (!eventKey) return;
  const record = await getPlatformConfigRecord(WEBHOOK_CONFIG_KEY, { events: [] });
  const existing = Array.isArray(record.value?.events) ? record.value.events : [];
  if (existing.some((entry) => entry.key === eventKey)) return;

  const nextEvents = [
    {
      key: String(eventKey).slice(0, 160),
      eventName: String(eventName || "").slice(0, 60),
      orderId: orderId ? String(orderId).slice(0, 80) : null,
      paymentId: paymentId ? String(paymentId).slice(0, 80) : null,
      provider: provider ? String(provider).slice(0, 40) : null,
      outcome: String(outcome || "PROCESSED").slice(0, 40),
      processedAt: new Date().toISOString(),
    },
    ...existing,
  ].slice(0, MAX_STORED_EVENTS);

  await upsertPlatformConfigRecord({
    configKey: WEBHOOK_CONFIG_KEY,
    category: "FINANCE",
    value: { events: nextEvents },
    updatedByUserId: null,
  });
}
