import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  changeSubscriptionPlan,
  getSubscriptionOverviewForBusiness,
  getSubscriptionPermissions,
} from "@/lib/subscription/service";

export async function GET() {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getSubscriptionPermissions(session);
  if (!perms.canRead) {
    return apiError("FORBIDDEN", "You do not have permission to view subscriptions.", 403);
  }

  try {
    const overview = await getSubscriptionOverviewForBusiness(session.business.id);
    return apiSuccess({ ...overview, permissions: perms });
  } catch (err) {
    console.error("GET /api/v1/subscription failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load subscription details.", 500);
  }
}

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getSubscriptionPermissions(session);
  if (!perms.canManage) {
    return apiError("FORBIDDEN", "Only the Business Owner can manage subscriptions.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const result = await changeSubscriptionPlan(session, body);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess(result.data, result.status || 200);
  } catch (err) {
    console.error("POST /api/v1/subscription failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to process subscription request.", 500);
  }
}
