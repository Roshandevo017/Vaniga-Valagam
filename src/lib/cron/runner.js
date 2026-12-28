import crypto from "node:crypto";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { createJobRun, finalizeJobRun } from "./history";
import {
  acquireJobLock,
  releaseJobLock,
  renewJobLock,
  verifyJobLockOwnership,
} from "./locking";
import { getJob } from "./registry";

function logStructured(level, event, payload) {
  const entry = {
    ts: new Date().toISOString(),
    level,
    component: "cron-runner",
    event,
    ...payload,
  };
  if (level === "error") {
    console.error(JSON.stringify(entry));
  } else {
    console.log(JSON.stringify(entry));
  }
}

/**
 * Executes a registered cron job with distributed locking, cooperative AbortSignal
 * cancellation, lock ownership verification, run history persistence, and structured logging.
 */
export async function executeCronJob(
  jobKey,
  {
    dryRun = false,
    batchSize = null,
    referenceDate = new Date(),
    triggeredBy = "UNKNOWN",
    graphql = executeAdminGraphql,
    persistHistory = true,
    timeoutGraceMs = 2000,
  } = {}
) {
  const job = getJob(jobKey);
  if (!job) {
    return { ok: false, status: "NOT_FOUND", error: `Unknown cron job: ${jobKey}` };
  }
  if (!job.enabled) {
    return { ok: false, status: "DISABLED", jobKey: job.key };
  }

  const runOwner = `${job.key}:${crypto.randomUUID()}`;
  const startedAtMs = Date.now();
  const startedAt = new Date(startedAtMs).toISOString();
  const effectiveBatchSize = Number(batchSize) || job.defaultBatchSize;
  const deadlineMs = startedAtMs + Math.floor(job.timeoutMs * 0.85);

  const lock = await acquireJobLock(job.key, runOwner, {
    ttlMs: job.timeoutMs,
    graphql,
    now: new Date(startedAtMs),
  });

  if (!lock.acquired) {
    logStructured("warn", "JOB_SKIPPED_LOCKED", {
      jobKey: job.key,
      triggeredBy,
      lockedUntil: lock.lockedUntil || null,
    });
    return {
      ok: true,
      status: "SKIPPED_LOCKED",
      jobKey: job.key,
      lockedUntil: lock.lockedUntil || null,
    };
  }

  let runId = null;
  if (persistHistory) {
    runId = await createJobRun(
      {
        jobKey: job.key,
        category: job.category,
        status: "RUNNING",
        triggeredBy,
        dryRun: Boolean(dryRun),
        startedAt,
        metadata: { batchSize: effectiveBatchSize, recoveredExpiredLock: lock.recoveredExpired },
      },
      { graphql }
    );
  }

  const abortController = new AbortController();
  let handlerSettled = false;
  let timeoutHandle = null;

  const assertLockOwnership = async () => {
    if (abortController.signal.aborted) {
      throw new Error(`Job "${job.key}" aborted: ${abortController.signal.reason?.message || "timeout"}`);
    }
    const check = await verifyJobLockOwnership(job.key, runOwner, { graphql });
    if (!check.owned) {
      const err = new Error(`Lock ownership lost for "${job.key}" (${check.reason})`);
      abortController.abort(err);
      throw err;
    }
    return check;
  };

  const renewLock = async (ttlMs = job.timeoutMs) => {
    if (abortController.signal.aborted) {
      return { renewed: false, reason: "ABORTED" };
    }
    return renewJobLock(job.key, runOwner, { ttlMs, graphql });
  };

  const handlerPromise = Promise.resolve()
    .then(() =>
      job.handler({
        dryRun: Boolean(dryRun),
        batchSize: effectiveBatchSize,
        referenceDate: referenceDate instanceof Date ? referenceDate : new Date(referenceDate),
        deadlineMs,
        signal: abortController.signal,
        isTimeRemaining: () => !abortController.signal.aborted && Date.now() < deadlineMs,
        assertLockOwnership,
        renewLock,
      })
    )
    .finally(() => {
      handlerSettled = true;
    });

  const timeoutPromise = new Promise((_, reject) => {
    timeoutHandle = setTimeout(() => {
      const timeoutErr = new Error(`Job "${job.key}" exceeded timeout (${job.timeoutMs}ms)`);
      abortController.abort(timeoutErr);
      reject(timeoutErr);
    }, job.timeoutMs);
  });

  try {
    const result = await Promise.race([handlerPromise, timeoutPromise]);
    clearTimeout(timeoutHandle);

    const finishedAtMs = Date.now();
    const durationMs = finishedAtMs - startedAtMs;
    const processedCount = Number(result?.processedCount ?? result?.scanned ?? 0);
    const succeededCount = Number(result?.succeededCount ?? result?.sentCount ?? 0);
    const failedCount = Number(result?.failedCount ?? 0);
    const skippedCount = Number(result?.skippedCount ?? 0);
    const finalStatus = failedCount > 0 ? (succeededCount > 0 ? "PARTIAL" : "FAILED") : "SUCCEEDED";

    if (persistHistory && runId) {
      await finalizeJobRun(
        runId,
        {
          status: finalStatus,
          finishedAt: new Date(finishedAtMs).toISOString(),
          durationMs,
          processedCount,
          succeededCount,
          failedCount,
          skippedCount,
          metadata: result?.metadata || result || null,
        },
        { graphql }
      );
    }

    logStructured("info", "JOB_COMPLETED", {
      jobKey: job.key,
      runId,
      status: finalStatus,
      dryRun: Boolean(dryRun),
      durationMs,
      processedCount,
      succeededCount,
      failedCount,
      skippedCount,
    });

    await releaseJobLock(job.key, runOwner, { graphql }).catch((releaseErr) => {
      logStructured("error", "LOCK_RELEASE_FAILED", {
        jobKey: job.key,
        error: releaseErr?.message || String(releaseErr),
      });
    });

    return {
      ok: finalStatus !== "FAILED",
      status: finalStatus,
      jobKey: job.key,
      runId,
      dryRun: Boolean(dryRun),
      durationMs,
      processedCount,
      succeededCount,
      failedCount,
      skippedCount,
      result,
    };
  } catch (err) {
    clearTimeout(timeoutHandle);
    const finishedAtMs = Date.now();
    const durationMs = finishedAtMs - startedAtMs;
    const isTimeout =
      abortController.signal.aborted && String(err?.message || "").includes("exceeded timeout");
    const finalStatus = isTimeout ? "TIMED_OUT" : "FAILED";

    if (persistHistory && runId) {
      await finalizeJobRun(
        runId,
        {
          status: finalStatus,
          finishedAt: new Date(finishedAtMs).toISOString(),
          durationMs,
          errorMessage: err?.message || "Job execution failed",
        },
        { graphql }
      );
    }

    logStructured("error", "JOB_FAILED", {
      jobKey: job.key,
      runId,
      status: finalStatus,
      durationMs,
      handlerSettled,
      error: err?.message || String(err),
    });

    // Wait briefly for cooperative cancellation so we do not release the lock while handler is still active.
    if (!handlerSettled && timeoutGraceMs > 0) {
      await Promise.race([
        handlerPromise.catch(() => {}),
        new Promise((resolve) => setTimeout(resolve, timeoutGraceMs)),
      ]);
    }

    if (handlerSettled) {
      await releaseJobLock(job.key, runOwner, { graphql }).catch((releaseErr) => {
        logStructured("error", "LOCK_RELEASE_FAILED", {
          jobKey: job.key,
          error: releaseErr?.message || String(releaseErr),
        });
      });
    } else {
      // Handler is still running beyond grace period: keep lock held until it settles or lease expires.
      logStructured("warn", "LOCK_RETAINED_FOR_ACTIVE_HANDLER", {
        jobKey: job.key,
        runId,
        runOwner,
      });
      handlerPromise
        .catch(() => {})
        .finally(() => {
          releaseJobLock(job.key, runOwner, { graphql }).catch(() => {});
        });
    }

    return {
      ok: false,
      status: finalStatus,
      jobKey: job.key,
      runId,
      durationMs,
      handlerSettled,
      error: err?.message || "Job execution failed",
    };
  }
}
