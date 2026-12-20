import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { revokeLoginSession } from "@/lib/admin/monitoringService";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const DELETE = withApiTelemetry("SECURITY", "/api/v1/admin/sessions/[recordId]", async (_request, context) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  try {
    const { recordId } = await context.params;
    const res = await revokeLoginSession(session, recordId);
    if (!res.ok) return apiError(res.code, res.message, res.status);
    return apiSuccess(res);
  } catch (err) {
    console.error("DELETE /api/v1/admin/sessions/[recordId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to revoke session.", 500);
  }
});
