import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  assertSuperAdminSession,
  assignOrUpdateSubscription,
  listPlatformSubscriptionsAndBilling,
} from "@/lib/admin/service";

export async function GET(request) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const { searchParams } = new URL(request.url);
    const result = await listPlatformSubscriptionsAndBilling({
      search: searchParams.get("q") || "",
      status: searchParams.get("status") || "ALL",
      planCode: searchParams.get("planCode") || "ALL",
    });
    return apiSuccess(result);
  } catch (err) {
    console.error("GET /api/v1/admin/subscriptions failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load subscriptions.", 500);
  }
}

export async function PATCH(request) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const result = await assignOrUpdateSubscription(session, body);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess(await listPlatformSubscriptionsAndBilling());
  } catch (err) {
    console.error("PATCH /api/v1/admin/subscriptions failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update subscription.", 500);
  }
}
