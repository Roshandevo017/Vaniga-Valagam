import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
} from "@/lib/auth/rateLimit";
import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { retryGovernanceNotification } from "@/lib/admin/governanceNotifications";

export async function POST(request, context) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  const ip = getClientIp(request);
  const rl = checkRateLimit(`admin:notif-retry:${session.user.id}:${ip}`, {
    maxRequests: 20,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  try {
    const { deliveryId } = await context.params;
    const result = await retryGovernanceNotification(session, deliveryId, {
      reason: body?.reason || "",
    });
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess(result.delivery);
  } catch (err) {
    console.error("POST /api/v1/admin/notifications/[deliveryId]/retry failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to retry governance notification.", 500);
  }
}
