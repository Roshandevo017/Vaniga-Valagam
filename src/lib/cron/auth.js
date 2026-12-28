import crypto from "node:crypto";
import { USER_ROLES } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";

function timingSafeMatch(provided, expected) {
  if (!provided || !expected) return false;
  const a = Buffer.from(String(provided), "utf8");
  const b = Buffer.from(String(expected), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Authorizes cron API requests via CRON_SECRET (constant-time) or SUPER_ADMIN session.
 */
export async function authorizeCronOrAdmin(request) {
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
    return {
      authorized: false,
      status: 401,
      code: "UNAUTHORIZED",
      message: "Invalid cron secret.",
    };
  }

  const session = await getServerSession();
  if (session.authenticated && session.user?.role === USER_ROLES.SUPER_ADMIN) {
    return {
      authorized: true,
      mode: "SUPER_ADMIN",
      actorUserId: session.user.id,
    };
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
