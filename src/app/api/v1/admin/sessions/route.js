import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { listLoginSessions } from "@/lib/admin/monitoringService";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const GET = withApiTelemetry("SECURITY", "/api/v1/admin/sessions", async (request) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  try {
    const { searchParams } = new URL(request.url);
    return apiSuccess(await listLoginSessions({
      status: searchParams.get("status") || "ALL",
      search: searchParams.get("q") || "",
    }));
  } catch (err) {
    console.error("GET /api/v1/admin/sessions failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load login sessions.", 500);
  }
});
