import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";

export const DEFAULT_LOCK_TTL_MS = Number(process.env.CRON_LOCK_TTL_MS) || 5 * 60 * 1000;

const Q_GET_LOCK = `
  query GetCronJobLock($jobKey: String!) {
    cronJobLocks(where: { jobKey: { eq: $jobKey } }, limit: 1) {
      id
      jobKey
      lockOwner
      lockedAt
      lockedUntil
    }
  }
`;

const M_INSERT_LOCK = `
  mutation InsertCronJobLock(
    $jobKey: String!
    $lockOwner: String!
    $lockedAt: Timestamp!
    $lockedUntil: Timestamp!
  ) {
    cronJobLock_insert(
      data: {
        jobKey: $jobKey
        lockOwner: $lockOwner
        lockedAt: $lockedAt
        lockedUntil: $lockedUntil
      }
    )
  }
`;

const M_DELETE_EXPIRED_LOCK = `
  mutation DeleteExpiredCronJobLock($id: UUID!, $now: Timestamp!) {
    cronJobLock_deleteMany(
      where: {
        id: { eq: $id }
        lockedUntil: { le: $now }
      }
    )
  }
`;

const M_RENEW_LOCK = `
  mutation RenewCronJobLock(
    $jobKey: String!
    $lockOwner: String!
    $now: Timestamp!
    $lockedUntil: Timestamp!
  ) {
    cronJobLock_updateMany(
      where: {
        jobKey: { eq: $jobKey }
        lockOwner: { eq: $lockOwner }
        lockedUntil: { gt: $now }
      }
      data: {
        lockedUntil: $lockedUntil
        updatedAt: $now
      }
    )
  }
`;

const M_RELEASE_LOCK = `
  mutation ReleaseCronJobLock($jobKey: String!, $lockOwner: String!) {
    cronJobLock_deleteMany(
      where: {
        jobKey: { eq: $jobKey }
        lockOwner: { eq: $lockOwner }
      }
    )
  }
`;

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

/**
 * Atomically acquires a distributed lease lock for `jobKey`.
 * Relies on PostgreSQL UNIQUE constraint on `cron_job_locks.job_key`.
 * Automatically reclaims expired leases before retrying insert.
 */
export async function acquireJobLock(
  jobKey,
  lockOwner,
  { ttlMs = DEFAULT_LOCK_TTL_MS, graphql = executeAdminGraphql, now = new Date() } = {}
) {
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const lockedAt = new Date(nowMs).toISOString();
  const lockedUntil = new Date(nowMs + Math.max(1000, ttlMs)).toISOString();

  try {
    await graphql(M_INSERT_LOCK, { jobKey, lockOwner, lockedAt, lockedUntil });
    return { acquired: true, lockOwner, lockedAt, lockedUntil, recoveredExpired: false };
  } catch (err) {
    if (!isUniqueConstraintError(err)) {
      throw err;
    }
  }

  // Lock already exists — inspect whether it is still active or expired.
  const data = await graphql(Q_GET_LOCK, { jobKey });
  const existing = data?.cronJobLocks?.[0];
  if (!existing) {
    // Race: lock was just released between insert and query; try once more.
    try {
      await graphql(M_INSERT_LOCK, { jobKey, lockOwner, lockedAt, lockedUntil });
      return { acquired: true, lockOwner, lockedAt, lockedUntil, recoveredExpired: false };
    } catch (retryErr) {
      if (isUniqueConstraintError(retryErr)) {
        return { acquired: false, reason: "LOCKED" };
      }
      throw retryErr;
    }
  }

  const existingUntilMs = new Date(existing.lockedUntil).getTime();
  if (Number.isFinite(existingUntilMs) && existingUntilMs > nowMs) {
    return {
      acquired: false,
      reason: "LOCKED",
      lockOwner: existing.lockOwner,
      lockedUntil: existing.lockedUntil,
    };
  }

  // Expired lease: delete only if still expired, then race to insert.
  await graphql(M_DELETE_EXPIRED_LOCK, { id: existing.id, now: lockedAt });
  try {
    await graphql(M_INSERT_LOCK, { jobKey, lockOwner, lockedAt, lockedUntil });
    return { acquired: true, lockOwner, lockedAt, lockedUntil, recoveredExpired: true };
  } catch (retryErr) {
    if (isUniqueConstraintError(retryErr)) {
      return { acquired: false, reason: "LOCKED" };
    }
    throw retryErr;
  }
}

/**
 * Verifies that `lockOwner` still holds an active (non-expired) lock for `jobKey`.
 */
export async function verifyJobLockOwnership(
  jobKey,
  lockOwner,
  { graphql = executeAdminGraphql, now = new Date() } = {}
) {
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const data = await graphql(Q_GET_LOCK, { jobKey });
  const existing = data?.cronJobLocks?.[0];
  if (!existing) {
    return { owned: false, reason: "NOT_FOUND" };
  }
  if (existing.lockOwner !== lockOwner) {
    return { owned: false, reason: "OWNER_MISMATCH", currentOwner: existing.lockOwner };
  }
  const untilMs = new Date(existing.lockedUntil).getTime();
  if (!Number.isFinite(untilMs) || untilMs <= nowMs) {
    return { owned: false, reason: "EXPIRED", lockedUntil: existing.lockedUntil };
  }
  return { owned: true, lock: existing };
}

/**
 * Extends the lease for `jobKey` only if `lockOwner` still holds a non-expired lock.
 */
export async function renewJobLock(
  jobKey,
  lockOwner,
  { ttlMs = DEFAULT_LOCK_TTL_MS, graphql = executeAdminGraphql, now = new Date() } = {}
) {
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const nowIso = new Date(nowMs).toISOString();
  const lockedUntil = new Date(nowMs + Math.max(1000, ttlMs)).toISOString();

  const res = await graphql(M_RENEW_LOCK, {
    jobKey,
    lockOwner,
    now: nowIso,
    lockedUntil,
  });
  const updatedCount = Number(res?.cronJobLock_updateMany ?? 0);
  if (updatedCount <= 0) {
    return { renewed: false, reason: "LOCK_LOST_OR_EXPIRED" };
  }
  return { renewed: true, lockedUntil };
}

/**
 * Releases a distributed lock ONLY if owned by `lockOwner`.
 * Prevents one execution from releasing another execution's lock.
 */
export async function releaseJobLock(
  jobKey,
  lockOwner,
  { graphql = executeAdminGraphql } = {}
) {
  const res = await graphql(M_RELEASE_LOCK, { jobKey, lockOwner });
  const deletedCount = Number(res?.cronJobLock_deleteMany ?? 0);
  return { released: deletedCount > 0, deletedCount };
}
