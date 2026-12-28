import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const root = process.cwd();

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

function createMockGraphql() {
  const locks = new Map();
  const runs = new Map();
  let seq = 1;

  return async function mockGraphql(query, variables = {}) {
    if (query.includes("cronJobLock_insert")) {
      const { jobKey, lockOwner, lockedAt, lockedUntil } = variables;
      if (locks.has(jobKey)) {
        throw new Error(`duplicate key value violates unique constraint "cron_job_locks_job_key_key"`);
      }
      const row = { id: `lock-${seq++}`, jobKey, lockOwner, lockedAt, lockedUntil };
      locks.set(jobKey, row);
      return { cronJobLock_insert: { id: row.id } };
    }

    if (query.includes("GetCronJobLock")) {
      const row = locks.get(variables.jobKey);
      return { cronJobLocks: row ? [row] : [] };
    }

    if (query.includes("DeleteExpiredCronJobLock")) {
      for (const [k, row] of locks.entries()) {
        if (row.id === variables.id && new Date(row.lockedUntil) <= new Date(variables.now)) {
          locks.delete(k);
        }
      }
      return { cronJobLock_deleteMany: 1 };
    }

    if (query.includes("RenewCronJobLock")) {
      const row = locks.get(variables.jobKey);
      if (
        row &&
        row.lockOwner === variables.lockOwner &&
        new Date(row.lockedUntil) > new Date(variables.now)
      ) {
        row.lockedUntil = variables.lockedUntil;
        row.updatedAt = variables.now;
        return { cronJobLock_updateMany: 1 };
      }
      return { cronJobLock_updateMany: 0 };
    }

    if (query.includes("ReleaseCronJobLock")) {
      const row = locks.get(variables.jobKey);
      if (row && row.lockOwner === variables.lockOwner) {
        locks.delete(variables.jobKey);
        return { cronJobLock_deleteMany: 1 };
      }
      return { cronJobLock_deleteMany: 0 };
    }

    if (query.includes("cronJobRun_insert")) {
      const id = `run-${seq++}`;
      runs.set(id, { id, ...variables, processedCount: 0, succeededCount: 0, failedCount: 0, skippedCount: 0 });
      return { cronJobRun_insert: { id } };
    }

    if (query.includes("cronJobRun_update")) {
      const existing = runs.get(variables.id);
      if (existing) {
        runs.set(variables.id, { ...existing, ...variables });
      }
      return { cronJobRun_update: { id: variables.id } };
    }

    if (query.includes("ListCronJobRuns")) {
      const list = Array.from(runs.values())
        .filter((r) => r.jobKey === variables.jobKey)
        .reverse()
        .slice(0, variables.limit || 20);
      return { cronJobRuns: list };
    }

    throw new Error(`Unhandled mock GraphQL query: ${query.slice(0, 80)}`);
  };
}

const graphql = createMockGraphql();

// 1. Lock acquisition, ownership verification, cross-owner release protection, renewal
const lock1 = await acquireJobLock("test_job", "owner-1", { ttlMs: 60_000, graphql });
assert.equal(lock1.acquired, true);

const own1 = await verifyJobLockOwnership("test_job", "owner-1", { graphql });
assert.equal(own1.owned, true);
const ownWrong = await verifyJobLockOwnership("test_job", "owner-2", { graphql });
assert.equal(ownWrong.owned, false);
assert.equal(ownWrong.reason, "OWNER_MISMATCH");

// Cross-owner release must fail
const wrongRelease = await releaseJobLock("test_job", "owner-2", { graphql });
assert.equal(wrongRelease.released, false);

// Renewal by owner-1 must succeed; by owner-2 must fail
const renewWrong = await renewJobLock("test_job", "owner-2", { ttlMs: 90_000, graphql });
assert.equal(renewWrong.renewed, false);
const renewRight = await renewJobLock("test_job", "owner-1", { ttlMs: 90_000, graphql });
assert.equal(renewRight.renewed, true);

const lock2 = await acquireJobLock("test_job", "owner-2", { ttlMs: 60_000, graphql });
assert.equal(lock2.acquired, false);
assert.equal(lock2.reason, "LOCKED");

// 2. Expired lock recovery
const futureNow = new Date(Date.now() + 200_000);
const lock3 = await acquireJobLock("test_job", "owner-3", {
  ttlMs: 60_000,
  graphql,
  now: futureNow,
});
assert.equal(lock3.acquired, true);
assert.equal(lock3.recoveredExpired, true);
await releaseJobLock("test_job", "owner-3", { graphql });

// 3. Dry-run execution & run history persistence
clearRegistryForTesting();
registerJob({
  key: "sample_dry_run",
  category: JOB_CATEGORIES.BUSINESS_OWNER,
  timeoutMs: 10_000,
  handler: async ({ dryRun, batchSize, assertLockOwnership }) => {
    await assertLockOwnership();
    return {
      processedCount: 5,
      succeededCount: dryRun ? 0 : 5,
      skippedCount: dryRun ? 5 : 0,
      metadata: { dryRun, batchSize },
    };
  },
});

const dryRes = await executeCronJob("sample_dry_run", {
  dryRun: true,
  batchSize: 10,
  triggeredBy: "CLI_LOCAL",
  graphql,
});
assert.equal(dryRes.ok, true);
assert.equal(dryRes.status, "SUCCEEDED");
assert.equal(dryRes.dryRun, true);
assert.equal(dryRes.skippedCount, 5);

// 4. Cooperative AbortSignal timeout + lock retention when handler is slow
let slowAborted = false;
let releaseSlowHandler;
const slowGate = new Promise((resolve) => {
  releaseSlowHandler = resolve;
});
registerJob({
  key: "sample_timeout_hung",
  category: JOB_CATEGORIES.PLATFORM,
  timeoutMs: 50,
  handler: async ({ signal }) => {
    signal.addEventListener("abort", () => {
      slowAborted = true;
    });
    await slowGate;
    return { processedCount: 1 };
  },
});

const timeoutRes = await executeCronJob("sample_timeout_hung", {
  triggeredBy: "CLI_LOCAL",
  timeoutGraceMs: 20,
  graphql,
});
assert.equal(timeoutRes.ok, false);
assert.equal(timeoutRes.status, "TIMED_OUT");
assert.equal(timeoutRes.handlerSettled, false);
assert.equal(slowAborted, true);

// Lock must STILL be held while hung handler has not settled
const lockDuringHung = await acquireJobLock("sample_timeout_hung", "intruder", { graphql });
assert.equal(lockDuringHung.acquired, false);

// Once slow handler settles, lock is released automatically
releaseSlowHandler();
await new Promise((r) => setTimeout(r, 30));
const lockAfterHungSettled = await acquireJobLock("sample_timeout_hung", "next-run", { graphql });
assert.equal(lockAfterHungSettled.acquired, true);
await releaseJobLock("sample_timeout_hung", "next-run", { graphql });

// 5. Failed execution recording & lock release
registerJob({
  key: "sample_failing",
  category: JOB_CATEGORIES.CUSTOMER,
  timeoutMs: 10_000,
  handler: async () => {
    throw new Error("Simulated provider outage");
  },
});

const failRes = await executeCronJob("sample_failing", {
  triggeredBy: "CLI_LOCAL",
  graphql,
});
assert.equal(failRes.ok, false);
assert.equal(failRes.status, "FAILED");
assert.match(failRes.error, /Simulated provider outage/);

const failRuns = await listJobRuns("sample_failing", { graphql });
assert.equal(failRuns.length, 1);
assert.equal(failRuns[0].status, "FAILED");
assert.match(failRuns[0].errorMessage, /Simulated provider outage/);

const lockAfterFail = await acquireJobLock("sample_failing", "owner-after-fail", { graphql });
assert.equal(lockAfterFail.acquired, true);

console.log("ALL MOCKED HARDENING TESTS PASSED.");
