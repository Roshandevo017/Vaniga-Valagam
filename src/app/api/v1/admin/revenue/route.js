import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { getRevenueAnalytics } from "@/lib/admin/financialService";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const GET = withApiTelemetry("FINANCE", "/api/v1/admin/revenue", async (request) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  try {
    const { searchParams } = new URL(request.url);
    const data = await getRevenueAnalytics({
      fromDate: searchParams.get("fromDate") || "",
      toDate: searchParams.get("toDate") || "",
      granularity: searchParams.get("granularity") || "monthly",
    });
    return apiSuccess(data);
  } catch (err) {
    console.error("GET /api/v1/admin/revenue failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load revenue analytics.", 500);
  }
});
