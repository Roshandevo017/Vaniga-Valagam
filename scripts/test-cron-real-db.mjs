import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const root = process.cwd();

// Ensure Firebase Admin SDK targets the local Data Connect emulator
if (!process.env.DATA_CONNECT_EMULATOR_HOST) {
  process.env.DATA_CONNECT_EMULATOR_HOST = "127.0.0.1:9399";
}
if (!process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) {
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = "vaiga-valagam";
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const target = path.join(root, "src", specifier.slice(2));
      const withExt = fs.existsSync(`${target}.js`) ? `${target}.js` : target;
      return nextResolve(pathToFileURL(withExt).href, context);
    }
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      !path.extname(specifier) &&
      context.parentURL?.startsWith("file://") &&
      !context.parentURL.includes("/node_modules/")
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const candidate = path.resolve(parentDir, `${specifier}.js`);
      if (fs.existsSync(candidate)) {
        return nextResolve(pathToFileURL(candidate).href, context);
      }
    }
    return nextResolve(specifier, context);
  },
});

const { executeAdminGraphql } = await import(
  pathToFileURL(path.join(root, "src/lib/firebase/dataconnectAdmin.js")).href
);
const { acquireJobLock, releaseJobLock, verifyJobLockOwnership, renewJobLock } = await import(
  pathToFileURL(path.join(root, "src/lib/cron/locking.js")).href
);
const { listJobRuns } = await import(
  pathToFileURL(path.join(root, "src/lib/cron/history.js")).href
);
const { registerJob, clearRegistryForTesting, JOB_CATEGORIES } = await import(
  pathToFileURL(path.join(root, "src/lib/cron/registry.js")).href
);
const { executeCronJob } = await import(
  pathToFileURL(path.join(root, "src/lib/cron/runner.js")).href
);

const TEST_PREFIX = `phase2a1_realdb_${Date.now()}`;
const LOCK_KEY_1 = `${TEST_PREFIX}_lock1`;
const LOCK_KEY_CONCURRENT = `${TEST_PREFIX}_concurrent`;
const LOCK_KEY_EXPIRED = `${TEST_PREFIX}_expired`;
const JOB_KEY_FAIL = `${TEST_PREFIX}_fail`;
const JOB_KEY_TIMEOUT = `${TEST_PREFIX}_timeout`;

async function cleanupTestRecords() {
  for (const jobKey of [LOCK_KEY_1, LOCK_KEY_CONCURRENT, LOCK_KEY_EXPIRED, JOB_KEY_FAIL, JOB_KEY_TIMEOUT]) {
    await executeAdminGraphql(
      `mutation CleanupLock($jobKey: String!) { cronJobLock_deleteMany(where: { jobKey: { eq: $jobKey } }) }`,
      { jobKey }
    ).catch(() => {});
    await executeAdminGraphql(
      `mutation CleanupRuns($jobKey: String!) { cronJobRun_deleteMany(where: { jobKey: { eq: $jobKey } }) }`,
      { jobKey }
    ).catch(() => {});
  }
}

try {
  await cleanupTestRecords();

  // 1. Real DB lock acquisition, ownership verification, renewal & cross-owner protection
  const acq1 = await acquireJobLock(LOCK_KEY_1, "real-owner-1", { ttlMs: 30_000 });
  assert.equal(acq1.acquired, true, "Real DB lock acquisition should succeed");

  const own1 = await verifyJobLockOwnership(LOCK_KEY_1, "real-owner-1");
  assert.equal(own1.owned, true, "Owner should be verified in real DB");

  const crossRelease = await releaseJobLock(LOCK_KEY_1, "real-owner-intruder");
  assert.equal(crossRelease.released, false, "Cross-owner release must be rejected by real DB");

  const renewOk = await renewJobLock(LOCK_KEY_1, "real-owner-1", { ttlMs: 60_000 });
  assert.equal(renewOk.renewed, true, "Lease renewal by owner should succeed in real DB");

  const ownRelease = await releaseJobLock(LOCK_KEY_1, "real-owner-1");
  assert.equal(ownRelease.released, true, "Owner release should succeed in real DB");

  // 2. Simultaneous concurrent lock attempts against real DB
  const [c1, c2] = await Promise.all([
    acquireJobLock(LOCK_KEY_CONCURRENT, "worker-A", { ttlMs: 30_000 }),
    acquireJobLock(LOCK_KEY_CONCURRENT, "worker-B", { ttlMs: 30_000 }),
  ]);
  const acquiredCount = [c1, c2].filter((r) => r.acquired).length;
  assert.equal(acquiredCount, 1, "Exactly one simultaneous caller must win the real DB unique lock");
  const winner = c1.acquired ? "worker-A" : "worker-B";
  await releaseJobLock(LOCK_KEY_CONCURRENT, winner);

  // 3. Expired lock recovery under concurrency against real DB
  const pastNow = new Date(Date.now() - 120_000);
  const expiredSeed = await acquireJobLock(LOCK_KEY_EXPIRED, "dead-worker", {
    ttlMs: 1000,
    now: pastNow,
  });
  assert.equal(expiredSeed.acquired, true, "Seeded expired lock");

  const [e1, e2] = await Promise.all([
    acquireJobLock(LOCK_KEY_EXPIRED, "recover-A", { ttlMs: 30_000 }),
    acquireJobLock(LOCK_KEY_EXPIRED, "recover-B", { ttlMs: 30_000 }),
  ]);
  const recoveredCount = [e1, e2].filter((r) => r.acquired).length;
  assert.equal(recoveredCount, 1, "Exactly one concurrent caller must recover an expired real DB lock");
  const recoverWinner = e1.acquired ? "recover-A" : "recover-B";
  await releaseJobLock(LOCK_KEY_EXPIRED, recoverWinner);

  // 4. Failed execution history & lock cleanup in real DB
  clearRegistryForTesting();
  registerJob({
    key: JOB_KEY_FAIL,
    category: JOB_CATEGORIES.PLATFORM,
    timeoutMs: 10_000,
    handler: async () => {
      throw new Error("Real DB failure test");
    },
  });

  const failRes = await executeCronJob(JOB_KEY_FAIL, { triggeredBy: "REAL_DB_TEST" });
  assert.equal(failRes.ok, false);
  assert.equal(failRes.status, "FAILED");

  const runs = await listJobRuns(JOB_KEY_FAIL);
  assert.equal(runs.length, 1);
  assert.equal(runs[0].status, "FAILED");
  assert.match(runs[0].errorMessage, /Real DB failure test/);

  const lockAfterFail = await verifyJobLockOwnership(JOB_KEY_FAIL, "any");
  assert.equal(lockAfterFail.owned, false);
  assert.equal(lockAfterFail.reason, "NOT_FOUND");

  // 5. Timeout & cooperative cancellation in real DB
  let aborted = false;
  registerJob({
    key: JOB_KEY_TIMEOUT,
    category: JOB_CATEGORIES.PLATFORM,
    timeoutMs: 60,
    handler: async ({ signal }) => {
      await new Promise((resolve) => {
        signal.addEventListener("abort", () => {
          aborted = true;
          resolve();
        });
      });
      return { processedCount: 0 };
    },
  });

  const timeoutRes = await executeCronJob(JOB_KEY_TIMEOUT, {
    triggeredBy: "REAL_DB_TEST",
    timeoutGraceMs: 500,
  });
  assert.equal(timeoutRes.ok, false);
  assert.equal(timeoutRes.status, "TIMED_OUT");
  assert.equal(aborted, true);

  console.log("ALL REAL DATABASE (DATA CONNECT EMULATOR + PGLITE) TESTS PASSED.");
} finally {
  await cleanupTestRecords();
}
