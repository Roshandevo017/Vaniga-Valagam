import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { updateNotificationTemplate } from "@/lib/admin/saasConfigService";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const PATCH = withApiTelemetry("SAAS_CONFIG", "/api/v1/admin/notification-templates/[templateId]", async (request, context) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  let body;
  try { body = await request.json(); } catch { return apiError("INVALID_JSON", "Invalid JSON.", 400); }
  try {
    const { templateId } = await context.params;
    const res = await updateNotificationTemplate(session, templateId, body);
    if (!res.ok) return apiError(res.code, res.message, res.status);
    return apiSuccess(res);
  } catch (err) {
    console.error("PATCH /api/v1/admin/notification-templates/[templateId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update template.", 500);
  }
});
