import { apiError, apiSuccess } from "@/lib/auth/session";
import { authorizeCronOrAdmin } from "@/lib/cron/auth";
import { runDueCronJobs } from "@/lib/cron/dispatcher";
import { ensureJobsRegistered, getRegisteredCronJobs } from "@/lib/cron/jobs";
import { getJob } from "@/lib/cron/registry";
import { executeCronJob } from "@/lib/cron/runner";

export async function POST(request) {
  const auth = await authorizeCronOrAdmin(request);
  if (!auth.authorized) {
    return apiError(auth.code, auth.message, auth.status);
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  ensureJobsRegistered();

  const dryRun = Boolean(body?.dryRun);
  let batchSize = null;
  if (body?.batchSize !== undefined && body?.batchSize !== null && body?.batchSize !== "") {
    const parsed = Number(body.batchSize);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100) {
      return apiError("VALIDATION_ERROR", "batchSize must be an integer between 1 and 100.", 422);
    }
    batchSize = parsed;
  }
  const referenceDate = body?.referenceDate ? new Date(body.referenceDate) : new Date();
  if (Number.isNaN(referenceDate.getTime())) {
    return apiError("VALIDATION_ERROR", "Invalid referenceDate.", 422);
  }

  const requestedJobKey = body?.jobKey ? String(body.jobKey).trim() : null;

  try {
    if (requestedJobKey) {
      const job = getJob(requestedJobKey);
      if (!job) {
        return apiError("NOT_FOUND", `Unknown cron job: ${requestedJobKey}`, 404);
      }
      const outcome = await executeCronJob(job.key, {
        dryRun,
        batchSize,
        referenceDate,
        triggeredBy: auth.mode,
      });
      return apiSuccess({
        triggeredBy: auth.mode,
        dryRun,
        results: [outcome],
      });
    }

    if (body?.dueOnly) {
      const dispatchRes = await runDueCronJobs({
        dryRun,
        batchSize,
        referenceDate,
        triggeredBy: auth.mode,
      });
      return apiSuccess({
        triggeredBy: auth.mode,
        ...dispatchRes,
      });
    }

    const jobs = getRegisteredCronJobs().filter((j) => j.enabled);
    const results = [];
    for (const job of jobs) {
      const outcome = await executeCronJob(job.key, {
        dryRun,
        batchSize,
        referenceDate,
        triggeredBy: auth.mode,
      });
      results.push(outcome);
    }

    return apiSuccess({
      triggeredBy: auth.mode,
      dryRun,
      executedCount: results.length,
      results,
    });
  } catch (err) {
    console.error("POST /api/v1/cron/run failed:", err?.message || err);
    return apiError("INTERNAL_ERROR", "Unable to execute cron job(s).", 500);
  }
}
