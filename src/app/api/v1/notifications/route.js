import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { USER_ROLES } from "@/lib/auth/rbac";
import {
  listUserNotifications,
  markAllNotificationsRead,
} from "@/lib/notifications/service";

function hasNotificationContext(session) {
  return Boolean(
    session.business?.id || session.user?.role === USER_ROLES.SUPER_ADMIN
  );
}

export async function GET(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!hasNotificationContext(session)) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const result = await listUserNotifications(session, {
      search: searchParams.get("q") || "",
      type: searchParams.get("type") || "ALL",
      status: searchParams.get("status") || "ALL",
      limit: searchParams.get("limit"),
    });
    return apiSuccess(result);
  } catch (err) {
    console.error("GET /api/v1/notifications failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load notifications.", 500);
  }
}

export async function PATCH(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!hasNotificationContext(session)) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    // Allow empty body to default to MARK_ALL_READ
  }

  const action = String(body?.action || "MARK_ALL_READ").trim().toUpperCase();
  if (action !== "MARK_ALL_READ") {
    return apiError("VALIDATION_ERROR", "Unsupported notification bulk action.", 422);
  }

  try {
    const result = await markAllNotificationsRead(session);
    return apiSuccess(result);
  } catch (err) {
    console.error("PATCH /api/v1/notifications failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to mark notifications as read.", 500);
  }
}
