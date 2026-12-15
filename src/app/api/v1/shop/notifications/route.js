import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  getShopPermissionsForSession,
  getStorefrontNotificationsOverview,
  triggerOrRetryStorefrontNotification,
  updateStorefrontNotificationConfig,
} from "@/lib/shop/service";

export async function GET() {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }
  const perms = getShopPermissionsForSession(session);
  if (!perms.canRead) {
    return apiError("FORBIDDEN", "You do not have permission to view storefront notifications.", 403);
  }

  try {
    const result = await getStorefrontNotificationsOverview(session);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess({ ...result.data, permissions: perms });
  } catch (err) {
    console.error("GET /api/v1/shop/notifications failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load storefront notifications.", 500);
  }
}

export async function PATCH(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }
  const perms = getShopPermissionsForSession(session);
  if (!perms.canManageSettings) {
    return apiError("FORBIDDEN", "Only Business Owner or Admin can manage notification templates.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const result = await updateStorefrontNotificationConfig(session, body);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess({ ...result.data, permissions: perms });
  } catch (err) {
    console.error("PATCH /api/v1/shop/notifications failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to save notification settings.", 500);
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
  const perms = getShopPermissionsForSession(session);
  if (!perms.canManageSettings && !perms.canManageOrders) {
    return apiError("FORBIDDEN", "You do not have permission to trigger or retry notifications.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const result = await triggerOrRetryStorefrontNotification(session, body);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess({ ...result.data, permissions: perms });
  } catch (err) {
    console.error("POST /api/v1/shop/notifications failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to process notification.", 500);
  }
}
