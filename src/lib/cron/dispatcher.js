import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { listJobRuns } from "./history";
import { ensureJobsRegistered, getRegisteredCronJobs } from "./jobs";
import { executeCronJob } from "./runner";
import { getLocalTimeParts } from "./timezone";

const TOLERANCE_MS = 30_000;

/**
 * Evaluates whether a registered cron job is due at `nowDate` based on its
 * `frequencyMinutes`, `timezone`, and most recent `CronJobRun`.
 * Supports missed-run recovery when `elapsedMs >= frequencyMs`.
 */
export function evaluateJobDue(job, lastRun, nowDate = new Date()) {
  if (!job?.enabled) {
    return { due: false, reason: "DISABLED" };
  }

  const nowMs = nowDate instanceof Date ? nowDate.getTime() : new Date(nowDate).getTime();
  const freqMs = Math.max(60_000, (Number(job.frequencyMinutes) || 60) * 60_000);

  if (!lastRun || !lastRun.startedAt) {
    return { due: true, reason: "NO_PRIOR_RUN", localTime: getLocalTimeParts(nowMs, job.timezone) };
  }

  if (lastRun.status === "RUNNING") {
    const startedMs = new Date(lastRun.startedAt).getTime();
    if (Number.isFinite(startedMs) && nowMs - startedMs < (Number(job.timeoutMs) || 120_000)) {
      return { due: false, reason: "CURRENTLY_RUNNING" };
    }
  }

  const lastStartedMs = new Date(lastRun.startedAt).getTime();
  if (!Number.isFinite(lastStartedMs)) {
    return { due: true, reason: "INVALID_LAST_RUN_TIMESTAMP" };
  }

  const elapsedMs = nowMs - lastStartedMs;
  if (elapsedMs + TOLERANCE_MS >= freqMs) {
    const missedMultiple = elapsedMs >= freqMs * 1.5;
    return {
      due: true,
      reason: missedMultiple ? "MISSED_RUN_RECOVERY" : "DUE_INTERVAL",
      elapsedMs,
      freqMs,
    };
  }

  return {
    due: false,
    reason: "NOT_DUE",
    nextDueInMs: Math.max(0, freqMs - elapsedMs),
  };
}

/**
 * Central scheduler dispatcher: evaluates all registered jobs (or `jobKeys` subset),
 * executes due jobs independently with failure isolation, and returns a summary.
 */
export async function runDueCronJobs({
  dryRun = false,
  batchSize = null,
  referenceDate = new Date(),
  triggeredBy = "SCHEDULER_DISPATCHER",
  jobKeys = null,
  graphql = executeAdminGraphql,
  force = false,
} = {}) {
  ensureJobsRegistered();
  const allJobs = getRegisteredCronJobs();
  const targetJobs = Array.isArray(jobKeys) && jobKeys.length > 0
    ? allJobs.filter((j) => jobKeys.includes(j.key))
    : allJobs;

  const dueJobs = [];
  const skippedNotDue = [];

  for (const job of targetJobs) {
    if (force) {
      dueJobs.push({ job, reason: "FORCED" });
      continue;
    }
    const recent = await listJobRuns(job.key, { limit: 1, graphql }).catch(() => []);
    const evaluation = evaluateJobDue(job, recent[0] || null, referenceDate);
    if (evaluation.due) {
      dueJobs.push({ job, reason: evaluation.reason });
    } else {
      skippedNotDue.push({ jobKey: job.key, reason: evaluation.reason, nextDueInMs: evaluation.nextDueInMs ?? null });
    }
  }

  const results = [];
  let failedCount = 0;

  for (const { job, reason } of dueJobs) {
    try {
      const outcome = await executeCronJob(job.key, {
        dryRun: Boolean(dryRun),
        batchSize,
        referenceDate,
        triggeredBy,
        graphql,
      });
      if (!outcome.ok) failedCount += 1;
      results.push({ dispatchReason: reason, ...outcome });
    } catch (err) {
      failedCount += 1;
      results.push({
        ok: false,
        status: "FAILED",
        jobKey: job.key,
        dispatchReason: reason,
        error: err?.message || "Dispatcher execution error",
      });
    }
  }

  return {
    ok: failedCount === 0,
    dryRun: Boolean(dryRun),
    totalEvaluated: targetJobs.length,
    dueCount: dueJobs.length,
    executedCount: results.length,
    skippedNotDueCount: skippedNotDue.length,
    failedCount,
    skippedNotDue,
    results,
  };
}
