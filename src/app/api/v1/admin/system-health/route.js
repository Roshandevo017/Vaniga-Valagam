import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { getSystemHealthMonitor } from "@/lib/admin/monitoringService";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const GET = withApiTelemetry("MONITORING", "/api/v1/admin/system-health", async (request) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  try {
    const { searchParams } = new URL(request.url);
    const recordSnapshot = searchParams.get("snapshot") === "1";
    return apiSuccess(await getSystemHealthMonitor(session, { recordSnapshot }));
  } catch (err) {
    console.error("GET /api/v1/admin/system-health failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to check system health.", 500);
  }
});
