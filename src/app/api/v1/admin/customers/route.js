import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { listPlatformCustomers } from "@/lib/admin/engagementService";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const GET = withApiTelemetry("ENGAGEMENT", "/api/v1/admin/customers", async (request) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  try {
    const { searchParams } = new URL(request.url);
    return apiSuccess(await listPlatformCustomers({
      search: searchParams.get("q") || "",
      businessId: searchParams.get("businessId") || "ALL",
      branchId: searchParams.get("branchId") || "ALL",
      page: Number(searchParams.get("page") || 1),
      pageSize: Number(searchParams.get("pageSize") || 20),
    }));
  } catch (err) {
    console.error("GET /api/v1/admin/customers failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load customers.", 500);
  }
});
