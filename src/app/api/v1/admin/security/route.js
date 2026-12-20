import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { getSecurityMonitoring } from "@/lib/admin/monitoringService";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const GET = withApiTelemetry("SECURITY", "/api/v1/admin/security", async (request) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  try {
    const { searchParams } = new URL(request.url);
    return apiSuccess(await getSecurityMonitoring({
      status: searchParams.get("status") || "ALL",
      severity: searchParams.get("severity") || "ALL",
    }));
  } catch (err) {
    console.error("GET /api/v1/admin/security failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load security events.", 500);
  }
});
