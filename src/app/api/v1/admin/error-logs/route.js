import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { listPlatformErrorLogs } from "@/lib/admin/monitoringService";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const GET = withApiTelemetry("MONITORING", "/api/v1/admin/error-logs", async (request) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  try {
    const { searchParams } = new URL(request.url);
    return apiSuccess(await listPlatformErrorLogs({
      search: searchParams.get("q") || "",
      module: searchParams.get("module") || "ALL",
      severity: searchParams.get("severity") || "ALL",
      errorType: searchParams.get("errorType") || "ALL",
    }));
  } catch (err) {
    console.error("GET /api/v1/admin/error-logs failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load error logs.", 500);
  }
});
