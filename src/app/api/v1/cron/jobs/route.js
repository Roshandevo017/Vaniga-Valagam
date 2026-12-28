import { apiError, apiSuccess } from "@/lib/auth/session";
import { authorizeCronOrAdmin } from "@/lib/cron/auth";
import { listJobRuns } from "@/lib/cron/history";
import { getRegisteredCronJobs } from "@/lib/cron/jobs";

export async function GET(request) {
  const auth = await authorizeCronOrAdmin(request);
  if (!auth.authorized) {
    return apiError(auth.code, auth.message, auth.status);
  }

  try {
    const jobs = getRegisteredCronJobs();
    const withLatest = await Promise.all(
      jobs.map(async (job) => {
        const latest = await listJobRuns(job.key, { limit: 1 }).catch(() => []);
        return {
          ...job,
          lastRun: latest[0]
            ? {
                id: latest[0].id,
                status: latest[0].status,
                dryRun: latest[0].dryRun,
                triggeredBy: latest[0].triggeredBy,
                startedAt: latest[0].startedAt,
                finishedAt: latest[0].finishedAt,
                durationMs: latest[0].durationMs,
                processedCount: latest[0].processedCount,
                succeededCount: latest[0].succeededCount,
                failedCount: latest[0].failedCount,
                skippedCount: latest[0].skippedCount,
              }
            : null,
        };
      })
    );

    return apiSuccess({
      count: withLatest.length,
      jobs: withLatest,
    });
  } catch (err) {
    console.error("GET /api/v1/cron/jobs failed:", err?.message || err);
    return apiError("INTERNAL_ERROR", "Unable to list cron jobs.", 500);
  }
}
