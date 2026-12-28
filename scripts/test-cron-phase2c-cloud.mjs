import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = process.cwd();

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const eq = t.indexOf("=");
    if (eq <= 0) continue;
    const k = t.slice(0, eq).trim();
    let v = t.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    if (!(k in process.env)) process.env[k] = v;
  }
}

loadEnvFile(path.join(root, ".env.local"));
loadEnvFile(path.join(root, ".env"));

// Enforce Cloud Data Connect PostgreSQL only
delete process.env.DATA_CONNECT_EMULATOR_HOST;
assert.equal(process.env.NEXT_PUBLIC_USE_DATACONNECT_EMULATOR, "false");

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/headers" || specifier === "next/server") {
      return nextResolve(`${specifier}.js`, context);
    }
    if (specifier.startsWith("@/")) {
      const target = path.join(root, "src", specifier.slice(2));
      const resolved = fs.existsSync(`${target}.js`)
        ? `${target}.js`
        : fs.existsSync(path.join(target, "index.js"))
        ? path.join(target, "index.js")
        : target;
      return nextResolve(pathToFileURL(resolved).href, context);
    }
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      !path.extname(specifier) &&
      context.parentURL?.startsWith("file://") &&
      !context.parentURL.includes("/node_modules/")
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const base = path.resolve(parentDir, specifier);
      const candidate = fs.existsSync(`${base}.js`)
        ? `${base}.js`
        : fs.existsSync(path.join(base, "index.js"))
        ? path.join(base, "index.js")
        : null;
      if (candidate) return nextResolve(pathToFileURL(candidate).href, context);
    }
    return nextResolve(specifier, context);
  },
});

const { executeAdminGraphql } = await import(
  pathToFileURL(path.join(root, "src/lib/firebase/dataconnectAdmin.js")).href
);
const { ensureJobsRegistered, getRegisteredCronJobs } = await import(
  pathToFileURL(path.join(root, "src/lib/cron/jobs/index.js")).href
);
const { registerJob, JOB_CATEGORIES } = await import(
  pathToFileURL(path.join(root, "src/lib/cron/registry.js")).href
);
const { evaluateJobDue, runDueCronJobs } = await import(
  pathToFileURL(path.join(root, "src/lib/cron/dispatcher.js")).href
);
const { getLocalTimeParts } = await import(
  pathToFileURL(path.join(root, "src/lib/cron/timezone.js")).href
);

// 1-3. Job registry validation (business + storefront)
ensureJobsRegistered();
const jobs = getRegisteredCronJobs();
assert.equal(jobs.length, 7, `Expected 7 registered jobs, got ${jobs.length}`);

const businessKeys = jobs.filter((j) => j.category === JOB_CATEGORIES.BUSINESS_OWNER).map((j) => j.key);
const customerKeys = jobs.filter((j) => j.category === JOB_CATEGORIES.CUSTOMER).map((j) => j.key);

assert.deepEqual(
  businessKeys.sort(),
  ["daily_sales_summary", "inventory_low_stock_alerts", "subscription_reminders"].sort()
);
assert.deepEqual(
  customerKeys.sort(),
  [
    "messaging_retry_queue",
    "promotional_offer_expiry",
    "reservation_expiry_cleanup",
    "reservation_expiry_reminders",
  ].sort()
);

for (const job of jobs) {
  assert.ok(job.timezone, `${job.key} missing timezone`);
  assert.ok(job.retryPolicy, `${job.key} missing retryPolicy`);
  assert.ok(job.idempotencyStrategy, `${job.key} missing idempotencyStrategy`);
  assert.ok(job.executionLimits, `${job.key} missing executionLimits`);
  assert.ok(job.notificationPolicy, `${job.key} missing notificationPolicy`);
  assert.equal(job.dryRunSupported, true, `${job.key} must support dryRun`);
}

// 4-6. Schedule/timezone correctness & missed schedule recovery
const istParts = getLocalTimeParts(new Date("2026-12-28T14:30:00Z"), "Asia/Kolkata");
assert.equal(istParts.hour, 20);
assert.equal(istParts.minute, 0);

const sampleJob = { enabled: true, frequencyMinutes: 30, timezone: "Asia/Kolkata", timeoutMs: 60_000 };
const nowMs = Date.now();
assert.equal(evaluateJobDue(sampleJob, null, new Date(nowMs)).reason, "NO_PRIOR_RUN");
assert.equal(
  evaluateJobDue(sampleJob, { status: "SUCCEEDED", startedAt: new Date(nowMs - 5 * 60_000).toISOString() }, new Date(nowMs)).due,
  false
);
const missedEval = evaluateJobDue(
  sampleJob,
  { status: "SUCCEEDED", startedAt: new Date(nowMs - 60 * 60_000).toISOString() },
  new Date(nowMs)
);
assert.equal(missedEval.due, true);
assert.equal(missedEval.reason, "MISSED_RUN_RECOVERY");

// 7 & 13. Concurrent dispatcher execution + failure isolation on Cloud PostgreSQL
const QA_PREFIX = `qa_p2c_${Date.now()}`;
const QA_FAIL_JOB = `${QA_PREFIX}_fail`;
const QA_OK_JOB = `${QA_PREFIX}_ok`;

registerJob({
  key: QA_FAIL_JOB,
  category: JOB_CATEGORIES.PLATFORM,
  frequencyMinutes: 5,
  timeoutMs: 10_000,
  handler: async () => {
    throw new Error("QA failure isolation test");
  },
});

registerJob({
  key: QA_OK_JOB,
  category: JOB_CATEGORIES.PLATFORM,
  frequencyMinutes: 5,
  timeoutMs: 10_000,
  handler: async () => {
    await new Promise((r) => setTimeout(r, 3000));
    return { processedCount: 2, succeededCount: 2, failedCount: 0, skippedCount: 0 };
  },
});

async function cleanupQa() {
  for (const jobKey of [QA_FAIL_JOB, QA_OK_JOB]) {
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
  await cleanupQa();

  // Failure isolation: QA_FAIL_JOB fails, QA_OK_JOB still succeeds
  const isoRes = await runDueCronJobs({
    dryRun: true,
    triggeredBy: "QA_PHASE_2C",
    jobKeys: [QA_FAIL_JOB, QA_OK_JOB],
    force: true,
  });
  assert.equal(isoRes.executedCount, 2);
  assert.equal(isoRes.failedCount, 1);
  const okOutcome = isoRes.results.find((r) => r.jobKey === QA_OK_JOB);
  assert.equal(okOutcome.ok, true);
  assert.equal(okOutcome.status, "SUCCEEDED");

  // Concurrent dispatcher execution on QA_OK_JOB: 1 SUCCEEDED, 1 SKIPPED_LOCKED
  const [d1, d2] = await Promise.all([
    runDueCronJobs({ dryRun: true, triggeredBy: "QA_CONC_1", jobKeys: [QA_OK_JOB], force: true }),
    runDueCronJobs({ dryRun: true, triggeredBy: "QA_CONC_2", jobKeys: [QA_OK_JOB], force: true }),
  ]);
  const statuses = [d1.results[0]?.status, d2.results[0]?.status];
  assert.ok(statuses.includes("SUCCEEDED"), `Expected SUCCEEDED in ${JSON.stringify(statuses)}`);
  assert.ok(statuses.includes("SKIPPED_LOCKED"), `Expected SKIPPED_LOCKED in ${JSON.stringify(statuses)}`);

  console.log("ALL PHASE 2C CLOUD INTEGRATION & DISPATCHER TESTS PASSED.");
} finally {
  await cleanupQa();
}
