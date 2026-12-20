import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { listNotificationTemplates } from "@/lib/admin/saasConfigService";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const GET = withApiTelemetry("SAAS_CONFIG", "/api/v1/admin/notification-templates", async () => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  try { return apiSuccess(await listNotificationTemplates()); } catch (err) {
    console.error("GET /api/v1/admin/notification-templates failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load templates.", 500);
  }
});
