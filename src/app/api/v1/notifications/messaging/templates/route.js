import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { USER_ROLES } from "@/lib/auth/rbac";
import {
  listMessagingTemplates,
  saveMessagingTemplate,
  syncWhatsAppTemplateStatuses,
} from "@/lib/messaging/configStore";

function canManageMessaging(session) {
  return [USER_ROLES.BUSINESS_OWNER, USER_ROLES.BUSINESS_ADMIN].includes(
    session.user?.role
  );
}

function canViewTemplates(session) {
  return [
    USER_ROLES.BUSINESS_OWNER,
    USER_ROLES.BUSINESS_ADMIN,
    USER_ROLES.BRANCH_MANAGER,
  ].includes(session.user?.role);
}

export async function GET(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "Active business context required.", 403);
  }
  if (!canViewTemplates(session)) {
    return apiError("FORBIDDEN", "Not authorized to view WhatsApp templates.", 403);
  }
  const { searchParams } = new URL(request.url);
  const channel = searchParams.get("channel") || "WHATSAPP";

  try {
    const data = await listMessagingTemplates({
      businessId: session.business.id,
      channel,
      includeGlobal: true,
    });
    return apiSuccess(data);
  } catch (err) {
    console.error("GET /api/v1/notifications/messaging/templates failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load messaging templates.", 500);
  }
}

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "Active business context required.", 403);
  }
  if (!canManageMessaging(session)) {
    return apiError("FORBIDDEN", "Only Business Owner or Admin can manage templates.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    if (String(body?.action || "").toUpperCase() === "SYNC_META") {
      const syncRes = await syncWhatsAppTemplateStatuses(session, session.business.id);
      if (!syncRes.ok) {
        return apiError(syncRes.status || "SYNC_FAILED", syncRes.error || "Template sync failed.", 400);
      }
      return apiSuccess(syncRes);
    }

    const res = await saveMessagingTemplate(session, body, { scope: "BUSINESS" });
    if (!res.ok) return apiError(res.code || "VALIDATION_ERROR", res.message, res.status || 422);
    return apiSuccess(res);
  } catch (err) {
    console.error("POST /api/v1/notifications/messaging/templates failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to save messaging template.", 500);
  }
}
