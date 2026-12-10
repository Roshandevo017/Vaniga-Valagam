import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { USER_ROLES } from "@/lib/auth/rbac";
import {
  getUserNotificationById,
  markNotificationRead,
} from "@/lib/notifications/service";

function hasNotificationContext(session) {
  return Boolean(
    session.business?.id || session.user?.role === USER_ROLES.SUPER_ADMIN
  );
}

export async function GET(_request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!hasNotificationContext(session)) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  try {
    const { notificationId } = await context.params;
    const result = await getUserNotificationById(session, notificationId);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess({ notification: result.notification });
  } catch (err) {
    console.error("GET /api/v1/notifications/[notificationId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load notification details.", 500);
  }
}

export async function PATCH(request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!hasNotificationContext(session)) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  if (typeof body?.isRead !== "boolean") {
    return apiError("VALIDATION_ERROR", "isRead boolean is required.", 422);
  }

  try {
    const { notificationId } = await context.params;
    const result = await markNotificationRead(session, notificationId, body.isRead);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess({ notification: result.notification });
  } catch (err) {
    console.error("PATCH /api/v1/notifications/[notificationId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update notification status.", 500);
  }
}
