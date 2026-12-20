import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { getApiMonitoringAnalytics } from "@/lib/admin/monitoringService";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const GET = withApiTelemetry("MONITORING", "/api/v1/admin/api-monitoring", async (request) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  try {
    const { searchParams } = new URL(request.url);
    return apiSuccess(await getApiMonitoringAnalytics({
      fromDate: searchParams.get("fromDate") || "",
      toDate: searchParams.get("toDate") || "",
    }));
  } catch (err) {
    console.error("GET /api/v1/admin/api-monitoring failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load API metrics.", 500);
  }
});
