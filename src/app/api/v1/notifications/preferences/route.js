import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  getNotificationPreferences,
  updateNotificationPreferences,
} from "@/lib/notifications/service";

export async function GET() {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  try {
    const result = await getNotificationPreferences(session);
    return apiSuccess(result);
  } catch (err) {
    console.error("GET /api/v1/notifications/preferences failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load notification preferences.", 500);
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

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const result = await updateNotificationPreferences(session, body);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess({
      preferences: result.preferences,
      allowedTypes: result.allowedTypes,
    });
  } catch (err) {
    console.error("PATCH /api/v1/notifications/preferences failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update notification preferences.", 500);
  }
}
