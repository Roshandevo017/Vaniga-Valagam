import crypto from "node:crypto";
import { USER_ROLES } from "@/lib/auth/rbac";
import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { runSubscriptionReminderJob } from "@/lib/subscription/reminders";

function timingSafeMatch(provided, expected) {
  if (!provided || !expected) return false;
  const a = Buffer.from(String(provided), "utf8");
  const b = Buffer.from(String(expected), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function authorizeCronOrAdmin(request) {
  const configuredSecret = String(process.env.CRON_SECRET || "").trim();
  const authHeader = request.headers.get("authorization") || "";
  const bearerToken = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const headerSecret = request.headers.get("x-cron-secret") || bearerToken;

  if (configuredSecret && headerSecret) {
    if (timingSafeMatch(headerSecret, configuredSecret)) {
      return { authorized: true, mode: "CRON_SECRET" };
    }
    return { authorized: false, status: 401, code: "UNAUTHORIZED", message: "Invalid cron secret." };
  }

  // Fallback: allow authenticated Super Admin to trigger manually
  const session = await getServerSession();
  if (session.authenticated && session.user?.role === USER_ROLES.SUPER_ADMIN) {
    return { authorized: true, mode: "SUPER_ADMIN" };
  }

  if (!configuredSecret) {
    return {
      authorized: false,
      status: 503,
      code: "CRON_SECRET_NOT_CONFIGURED",
      message: "CRON_SECRET is not configured on this server.",
    };
  }

  return {
    authorized: false,
    status: 401,
    code: "UNAUTHORIZED",
    message: "Missing or invalid cron authorization.",
  };
}

async function handleReminderTrigger(request, options = {}) {
  const auth = await authorizeCronOrAdmin(request);
  if (!auth.authorized) {
    return apiError(auth.code, auth.message, auth.status);
  }

  try {
    const result = await runSubscriptionReminderJob({
      dryRun: Boolean(options.dryRun),
      batchSize: options.batchSize ? Number(options.batchSize) : 20,
      referenceDate: options.referenceDate ? new Date(options.referenceDate) : new Date(),
    });
    return apiSuccess({
      triggeredBy: auth.mode,
      ...result,
    });
  } catch (err) {
    console.error("Subscription reminder cron failed:", err?.message || err);
    return apiError("INTERNAL_ERROR", "Unable to execute subscription reminder job.", 500);
  }
}

export async function GET(request) {
  const url = new URL(request.url);
  return handleReminderTrigger(request, {
    dryRun: url.searchParams.get("dryRun") === "true",
    batchSize: url.searchParams.get("batchSize"),
    referenceDate: url.searchParams.get("referenceDate"),
  });
}

export async function POST(request) {
  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  return handleReminderTrigger(request, body);
}
