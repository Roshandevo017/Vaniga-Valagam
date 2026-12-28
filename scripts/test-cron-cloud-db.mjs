import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = process.cwd();

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(root, ".env.local"));
loadEnvFile(path.join(root, ".env"));

// Enforce cloud database only
delete process.env.DATA_CONNECT_EMULATOR_HOST;
assert.equal(process.env.NEXT_PUBLIC_USE_DATACONNECT_EMULATOR, "false");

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

const QA_PREFIX = `qa_cloud_${Date.now()}`;
const LOCK_KEY_1 = `${QA_PREFIX}_lock1`;
const LOCK_KEY_CONCURRENT = `${QA_PREFIX}_concurrent`;
const LOCK_KEY_EXPIRED = `${QA_PREFIX}_expired`;
const JOB_KEY_IDEM = `${QA_PREFIX}_idem`;
const JOB_KEY_FAIL = `${QA_PREFIX}_fail`;
const JOB_KEY_TIMEOUT = `${QA_PREFIX}_timeout`;

async function cleanupQaRecords() {
  for (const jobKey of [
    LOCK_KEY_1,
    LOCK_KEY_CONCURRENT,
    LOCK_KEY_EXPIRED,
    JOB_KEY_IDEM,
    JOB_KEY_FAIL,
    JOB_KEY_TIMEOUT,
  ]) {
    await executeAdminGraphql(
      `mutation CleanupQaLock($jobKey: String!) { cronJobLock_deleteMany(where: { jobKey: { eq: $jobKey } }) }`,
      { jobKey }
    ).catch(() => {});
    await executeAdminGraphql(
      `mutation CleanupQaRuns($jobKey: String!) { cronJobRun_deleteMany(where: { jobKey: { eq: $jobKey } }) }`,
      { jobKey }
    ).catch(() => {});
  }
}

try {
  await cleanupQaRecords();

  // 1. Cloud lock acquisition, ownership, cross-owner protection, lease renewal, release
  const acq1 = await acquireJobLock(LOCK_KEY_1, "qa-owner-1", { ttlMs: 30_000 });
  assert.equal(acq1.acquired, true, "Cloud lock acquisition should succeed");

  const own1 = await verifyJobLockOwnership(LOCK_KEY_1, "qa-owner-1");
  assert.equal(own1.owned, true, "Cloud lock ownership should verify");

  const wrongRelease = await releaseJobLock(LOCK_KEY_1, "qa-intruder");
  assert.equal(wrongRelease.released, false, "Cross-owner release must be rejected");

  const renewOk = await renewJobLock(LOCK_KEY_1, "qa-owner-1", { ttlMs: 60_000 });
  assert.equal(renewOk.renewed, true, "Cloud lease renewal should succeed");

  const ownRelease = await releaseJobLock(LOCK_KEY_1, "qa-owner-1");
  assert.equal(ownRelease.released, true, "Owner lock release should succeed");

  // 2. Concurrent execution prevention on cloud DB
  const [c1, c2] = await Promise.all([
    acquireJobLock(LOCK_KEY_CONCURRENT, "qa-worker-A", { ttlMs: 30_000 }),
    acquireJobLock(LOCK_KEY_CONCURRENT, "qa-worker-B", { ttlMs: 30_000 }),
  ]);
  assert.equal([c1, c2].filter((r) => r.acquired).length, 1, "Only 1 concurrent worker may acquire cloud lock");
  await releaseJobLock(LOCK_KEY_CONCURRENT, c1.acquired ? "qa-worker-A" : "qa-worker-B");

  // 3. Expired lease recovery under concurrency on cloud DB
  const expiredSeed = await acquireJobLock(LOCK_KEY_EXPIRED, "qa-dead-worker", {
    ttlMs: 1000,
    now: new Date(Date.now() - 120_000),
  });
  assert.equal(expiredSeed.acquired, true);

  const [e1, e2] = await Promise.all([
    acquireJobLock(LOCK_KEY_EXPIRED, "qa-recover-A", { ttlMs: 30_000 }),
    acquireJobLock(LOCK_KEY_EXPIRED, "qa-recover-B", { ttlMs: 30_000 }),
  ]);
  assert.equal([e1, e2].filter((r) => r.acquired).length, 1, "Only 1 worker may recover expired cloud lock");
  await releaseJobLock(LOCK_KEY_EXPIRED, e1.acquired ? "qa-recover-A" : "qa-recover-B");

  // 4. Idempotency + Run history persistence on cloud DB
  clearRegistryForTesting();
  let sideEffectCount = 0;
  const processedKeys = new Set();
  registerJob({
    key: JOB_KEY_IDEM,
    category: JOB_CATEGORIES.PLATFORM,
    timeoutMs: 10_000,
    handler: async ({ dryRun }) => {
      if (!dryRun && !processedKeys.has("qa-item-1")) {
        processedKeys.add("qa-item-1");
        sideEffectCount += 1;
      }
      return { processedCount: 1, succeededCount: dryRun ? 0 : 1, skippedCount: dryRun ? 1 : 0 };
    },
  });

  const run1 = await executeCronJob(JOB_KEY_IDEM, { dryRun: false, triggeredBy: "QA_CLOUD" });
  const run2 = await executeCronJob(JOB_KEY_IDEM, { dryRun: false, triggeredBy: "QA_CLOUD" });
  assert.equal(run1.ok, true);
  assert.equal(run2.ok, true);
  assert.equal(sideEffectCount, 1, "Idempotent handler must not duplicate side effects");
  const idemRuns = await listJobRuns(JOB_KEY_IDEM);
  assert.equal(idemRuns.length, 2, "Cloud CronJobRun history must persist both runs");

  // 5. Failure recording & lock cleanup on cloud DB
  registerJob({
    key: JOB_KEY_FAIL,
    category: JOB_CATEGORIES.PLATFORM,
    timeoutMs: 10_000,
    handler: async () => {
      throw new Error("QA cloud failure test");
    },
  });
  const failRes = await executeCronJob(JOB_KEY_FAIL, { triggeredBy: "QA_CLOUD" });
  assert.equal(failRes.ok, false);
  assert.equal(failRes.status, "FAILED");
  const failRuns = await listJobRuns(JOB_KEY_FAIL);
  assert.equal(failRuns.length, 1);
  assert.equal(failRuns[0].status, "FAILED");
  const lockCheck = await verifyJobLockOwnership(JOB_KEY_FAIL, "any");
  assert.equal(lockCheck.owned, false);

  // 6. Timeout handling on cloud DB
  registerJob({
    key: JOB_KEY_TIMEOUT,
    category: JOB_CATEGORIES.PLATFORM,
    timeoutMs: 80,
    handler: async ({ signal }) => {
      await new Promise((resolve) => signal.addEventListener("abort", resolve));
      return { processedCount: 0 };
    },
  });
  const timeoutRes = await executeCronJob(JOB_KEY_TIMEOUT, {
    triggeredBy: "QA_CLOUD",
    timeoutGraceMs: 1000,
  });
  assert.equal(timeoutRes.ok, false);
  assert.equal(timeoutRes.status, "TIMED_OUT");

  console.log("ALL CLOUD DATABASE INTEGRATION TESTS PASSED.");
} finally {
  await cleanupQaRecords();
}
