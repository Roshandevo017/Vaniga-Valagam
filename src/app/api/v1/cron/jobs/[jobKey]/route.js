import { apiError, apiSuccess } from "@/lib/auth/session";
import { authorizeCronOrAdmin } from "@/lib/cron/auth";
import { listJobRuns } from "@/lib/cron/history";
import { ensureJobsRegistered } from "@/lib/cron/jobs";
import { getJob } from "@/lib/cron/registry";
import { executeCronJob } from "@/lib/cron/runner";

export async function GET(request, context) {
  const auth = await authorizeCronOrAdmin(request);
  if (!auth.authorized) {
    return apiError(auth.code, auth.message, auth.status);
  }

  ensureJobsRegistered();
  const params = await context?.params;
  const jobKey = String(params?.jobKey || "").trim();
  const job = getJob(jobKey);
  if (!job) {
    return apiError("NOT_FOUND", `Unknown cron job: ${jobKey}`, 404);
  }

  const url = new URL(request.url);
  const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit")) || 20));
  const offset = Math.max(0, Number(url.searchParams.get("offset")) || 0);

  try {
    const all = await listJobRuns(job.key, { limit: Math.min(100, limit + offset) });
    const paged = all.slice(offset, offset + limit).map((r) => ({
      id: r.id,
      jobKey: r.jobKey,
      category: r.category,
      status: r.status,
      triggeredBy: r.triggeredBy,
      dryRun: r.dryRun,
      startedAt: r.startedAt,
      finishedAt: r.finishedAt,
      durationMs: r.durationMs,
      processedCount: r.processedCount,
      succeededCount: r.succeededCount,
      failedCount: r.failedCount,
      skippedCount: r.skippedCount,
      errorMessage: r.errorMessage || null,
    }));

    return apiSuccess({
      jobKey: job.key,
      category: job.category,
      schedule: job.schedule,
      pagination: { limit, offset, returned: paged.length },
      runs: paged,
    });
  } catch (err) {
    console.error(`GET /api/v1/cron/jobs/${job.key} failed:`, err?.message || err);
    return apiError("INTERNAL_ERROR", "Unable to fetch job run history.", 500);
  }
}

export async function POST(request, context) {
  const auth = await authorizeCronOrAdmin(request);
  if (!auth.authorized) {
    return apiError(auth.code, auth.message, auth.status);
  }

  ensureJobsRegistered();
  const params = await context?.params;
  const jobKey = String(params?.jobKey || "").trim();
  const job = getJob(jobKey);
  if (!job) {
    return apiError("NOT_FOUND", `Unknown cron job: ${jobKey}`, 404);
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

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

  try {
    const outcome = await executeCronJob(job.key, {
      dryRun,
      batchSize,
      referenceDate,
      triggeredBy: auth.mode,
    });
    return apiSuccess({
      triggeredBy: auth.mode,
      ...outcome,
    });
  } catch (err) {
    console.error(`POST /api/v1/cron/jobs/${job.key} failed:`, err?.message || err);
    return apiError("INTERNAL_ERROR", "Unable to execute cron job.", 500);
  }
}
