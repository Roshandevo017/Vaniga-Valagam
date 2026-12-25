import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { USER_ROLES } from "@/lib/auth/rbac";
import { updateBusinessMessagingConfig } from "@/lib/messaging/configStore";
import { getBusinessMessagingOverview } from "@/lib/messaging/engine";

function canManageMessaging(session) {
  return [USER_ROLES.BUSINESS_OWNER, USER_ROLES.BUSINESS_ADMIN].includes(
    session.user?.role
  );
}

export async function GET() {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "Active business context required.", 403);
  }

  try {
    if (!canManageMessaging(session)) return apiError("FORBIDDEN", "Messaging access required.", 403);
    const data = await getBusinessMessagingOverview(session.business.id);
    return apiSuccess({
      ...data,
      permissions: {
        canManage: canManageMessaging(session),
      },
    });
  } catch (err) {
    console.error("GET /api/v1/notifications/messaging failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load messaging engine overview.", 500);
  }
}

export async function PATCH(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "Active business context required.", 403);
  }
  if (!canManageMessaging(session)) {
    return apiError(
      "FORBIDDEN",
      "Only Business Owner or Business Admin can update WhatsApp/SMS configuration.",
      403
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const res = await updateBusinessMessagingConfig(session, body);
    if (!res.ok) return apiError(res.code || "VALIDATION_ERROR", res.message, res.status || 422);
    return apiSuccess(res);
  } catch (err) {
    console.error("PATCH /api/v1/notifications/messaging failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to save messaging configuration.", 500);
  }
}
