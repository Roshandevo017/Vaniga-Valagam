import { apiError, apiSuccess } from "@/lib/auth/session";
import { authorizeCronOrAdmin } from "@/lib/cron/auth";
import { ensureJobsRegistered } from "@/lib/cron/jobs";
import { executeCronJob } from "@/lib/cron/runner";

export async function GET() {
  return apiError(
    "METHOD_NOT_ALLOWED",
    "State-mutating GET is disabled. Use POST /api/v1/cron/subscription-reminders or POST /api/v1/cron/run.",
    405
  );
}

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

  try {
    const outcome = await executeCronJob("subscription_reminders", {
      dryRun: Boolean(body?.dryRun),
      batchSize: body?.batchSize ? Number(body.batchSize) : 20,
      referenceDate: body?.referenceDate ? new Date(body.referenceDate) : new Date(),
      triggeredBy: auth.mode,
    });
    return apiSuccess({
      triggeredBy: auth.mode,
      ...outcome,
      ...(outcome.result?.metadata || {}),
    });
  } catch (err) {
    console.error("Subscription reminder cron failed:", err?.message || err);
    return apiError("INTERNAL_ERROR", "Unable to execute subscription reminder job.", 500);
  }
}
