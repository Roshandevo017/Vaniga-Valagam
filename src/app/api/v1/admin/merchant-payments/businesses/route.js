import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { listAllBusinessMerchantMonitoring } from "@/lib/admin/merchantPaymentGovernance";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const GET = withApiTelemetry("MERCHANT_PAYMENTS", "/api/v1/admin/merchant-payments/businesses", async (request) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const { searchParams } = new URL(request.url);
    const data = await listAllBusinessMerchantMonitoring({
      search: searchParams.get("q") || "",
      provider: searchParams.get("provider") || "ALL",
      mode: searchParams.get("mode") || "ALL",
      status: searchParams.get("status") || "ALL",
      suspended: searchParams.get("suspended") || "ALL",
      page: Number(searchParams.get("page") || 1),
      pageSize: Number(searchParams.get("pageSize") || 20),
    });
    return apiSuccess(data);
  } catch (err) {
    console.error("GET /api/v1/admin/merchant-payments/businesses failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load business merchant list.", 500);
  }
});
