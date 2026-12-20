import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { getPlatformHealthMonitor } from "@/lib/admin/platformManagement";

export async function GET(request) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const { searchParams } = new URL(request.url);
    const result = await getPlatformHealthMonitor({
      search: searchParams.get("q") || "",
      healthStatus: searchParams.get("healthStatus") || "ALL",
    });
    return apiSuccess(result);
  } catch (err) {
    console.error("GET /api/v1/admin/health failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load business health monitor.", 500);
  }
}
