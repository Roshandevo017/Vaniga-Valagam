import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import {
  getPlatformConfigRecord,
  upsertPlatformConfigRecord,
} from "@/lib/admin/platformConfigStore";

export const MIGRATION_STATE_KEY = "MERCHANT_PAY_MIGRATION_STATE";
export const SYNC_RETRY_QUEUE_KEY = "MERCHANT_PAY_SYNC_RETRY_QUEUE";

export const MIGRATION_PHASES = {
  LEGACY_ACTIVE: "LEGACY_ACTIVE",
  BACKFILL_IN_PROGRESS: "BACKFILL_IN_PROGRESS",
  DUAL_WRITE: "DUAL_WRITE",
  RECONCILIATION: "RECONCILIATION",
  SHADOW_READ: "SHADOW_READ",
  NORMALIZED_ACTIVE: "NORMALIZED_ACTIVE",
};

const VALID_PHASES = new Set(Object.values(MIGRATION_PHASES));

function isNormalizedActivationExplicitlyAllowed() {
  return String(process.env.ALLOW_NORMALIZED_PAYMENTS_ACTIVATION || "").trim().toLowerCase() === "true";
}

function defaultState() {
  return {
    phase: MIGRATION_PHASES.LEGACY_ACTIVE,
    dualWriteEnabled: false,
    shadowReadEnabled: false,
    normalizedReadPrimary: false,
    lastTransitionAt: null,
    lastTransitionBy: null,
    lastReconciliationAt: null,
    lastReconciliationSummary: null,
    notes: "Initial state. Legacy platform_configs storage is authoritative.",
  };
}

export async function getMerchantPaymentMigrationState() {
  const rec = await getPlatformConfigRecord(MIGRATION_STATE_KEY, defaultState());
  const val = { ...defaultState(), ...(rec.value || {}) };
  if (!VALID_PHASES.has(val.phase)) {
    val.phase = MIGRATION_PHASES.LEGACY_ACTIVE;
  }
  // Safety lock: never report normalizedReadPrimary=true without explicit activation flag
  if (val.phase === MIGRATION_PHASES.NORMALIZED_ACTIVE && !isNormalizedActivationExplicitlyAllowed()) {
    val.normalizedReadPrimary = false;
    val.activationBlockedReason = "ALLOW_NORMALIZED_PAYMENTS_ACTIVATION=true is not set (awaiting final QA approval).";
  }
  return {
    state: val,
    version: rec.version || 0,
    recordId: rec.id || null,
    updatedAt: rec.updatedAt || null,
  };
}

export async function setMerchantPaymentMigrationPhase({
  phase,
  actorUserId = null,
  notes = "",
  reconciliationSummary = null,
}) {
  const target = String(phase || "").trim().toUpperCase();
  if (!VALID_PHASES.has(target)) {
    return { ok: false, status: 422, code: "INVALID_PHASE", message: `Unsupported migration phase: ${phase}` };
  }
  if (target === MIGRATION_PHASES.NORMALIZED_ACTIVE && !isNormalizedActivationExplicitlyAllowed()) {
    return {
      ok: false,
      status: 403,
      code: "ACTIVATION_LOCKED",
      message: "NORMALIZED_ACTIVE cannot be enabled until final QA approval sets ALLOW_NORMALIZED_PAYMENTS_ACTIVATION=true.",
    };
  }

  const current = await getMerchantPaymentMigrationState();
  const now = new Date().toISOString();
  const next = {
    ...current.state,
    phase: target,
    dualWriteEnabled: [
      MIGRATION_PHASES.DUAL_WRITE,
      MIGRATION_PHASES.RECONCILIATION,
      MIGRATION_PHASES.SHADOW_READ,
      MIGRATION_PHASES.NORMALIZED_ACTIVE,
    ].includes(target),
    shadowReadEnabled: [MIGRATION_PHASES.SHADOW_READ].includes(target),
    normalizedReadPrimary: target === MIGRATION_PHASES.NORMALIZED_ACTIVE,
    lastTransitionAt: now,
    lastTransitionBy: actorUserId || null,
    notes: String(notes || "").slice(0, 400),
    ...(reconciliationSummary
      ? { lastReconciliationAt: now, lastReconciliationSummary: reconciliationSummary }
      : {}),
  };
  delete next.activationBlockedReason;

  if (current.recordId) {
    const res = await executeAdminGraphql(
      `mutation UpdateMigrationPhaseAtomic(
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
        id: current.recordId,
        expectedVersion: Number(current.version || 1),
        valueJson: JSON.stringify(next),
        nextVersion: Number(current.version || 1) + 1,
        updatedByUserId: actorUserId || null,
        updatedAt: now,
      }
    );
    if (Number(res?.platformConfig_updateMany ?? 0) !== 1) {
      return { ok: false, status: 409, code: "CONFLICT", message: "Migration state updated concurrently. Retry." };
    }
    return { ok: true, state: next, version: Number(current.version || 1) + 1 };
  }

  await upsertPlatformConfigRecord({
    configKey: MIGRATION_STATE_KEY,
    category: "SAAS_CONFIG",
    value: next,
    updatedByUserId: actorUserId || null,
  });
  return { ok: true, state: next, version: 1 };
}

/**
 * Durable retry queue for dual-write sync failures so no update during backfill
 * or dual-write is silently dropped.
 */
export async function enqueueSyncRetry({ entityType, entityId, error }) {
  try {
    const rec = await getPlatformConfigRecord(SYNC_RETRY_QUEUE_KEY, { items: [] });
    const items = Array.isArray(rec.value?.items) ? rec.value.items : [];
    const exists = items.find((i) => i.entityType === entityType && i.entityId === entityId);
    const now = new Date().toISOString();
    let next;
    if (exists) {
      next = items.map((i) =>
        i.entityType === entityType && i.entityId === entityId
          ? { ...i, attempts: Number(i.attempts || 1) + 1, lastError: String(error || "").slice(0, 200), updatedAt: now }
          : i
      );
    } else {
      next = [
        {
          entityType,
          entityId,
          attempts: 1,
          lastError: String(error || "").slice(0, 200),
          createdAt: now,
          updatedAt: now,
        },
        ...items,
      ].slice(0, 500);
    }
    await upsertPlatformConfigRecord({
      configKey: SYNC_RETRY_QUEUE_KEY,
      category: "SAAS_CONFIG",
      value: { items: next },
    });
  } catch {
    // Non-blocking fallback
  }
}

export async function dequeueSyncRetry({ entityType, entityId }) {
  try {
    const rec = await getPlatformConfigRecord(SYNC_RETRY_QUEUE_KEY, { items: [] });
    const items = Array.isArray(rec.value?.items) ? rec.value.items : [];
    const next = items.filter((i) => !(i.entityType === entityType && i.entityId === entityId));
    if (next.length !== items.length) {
      await upsertPlatformConfigRecord({
        configKey: SYNC_RETRY_QUEUE_KEY,
        category: "SAAS_CONFIG",
        value: { items: next },
      });
    }
  } catch {
    // Non-blocking
  }
}
