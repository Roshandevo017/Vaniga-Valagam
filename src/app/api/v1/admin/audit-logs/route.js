import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { listEnhancedAuditLogs } from "@/lib/admin/monitoringService";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const GET = withApiTelemetry("SECURITY", "/api/v1/admin/audit-logs", async (request) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  try {
    const { searchParams } = new URL(request.url);
    return apiSuccess(await listEnhancedAuditLogs({
      search: searchParams.get("q") || "",
      action: searchParams.get("action") || "ALL",
      targetType: searchParams.get("targetType") || "ALL",
      fromDate: searchParams.get("fromDate") || "",
      toDate: searchParams.get("toDate") || "",
      page: Number(searchParams.get("page") || 1),
      pageSize: Number(searchParams.get("pageSize") || 25),
    }));
  } catch (err) {
    console.error("GET /api/v1/admin/audit-logs failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load audit logs.", 500);
  }
});
