import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { listBranchMerchantMonitoring } from "@/lib/admin/merchantPaymentGovernance";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const GET = withApiTelemetry("MERCHANT_PAYMENTS", "/api/v1/admin/merchant-payments/branches", async (request) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const { searchParams } = new URL(request.url);
    const data = await listBranchMerchantMonitoring({
      search: searchParams.get("q") || "",
      businessId: searchParams.get("businessId") || "",
      page: Number(searchParams.get("page") || 1),
      pageSize: Number(searchParams.get("pageSize") || 25),
    });
    return apiSuccess(data);
  } catch (err) {
    console.error("GET /api/v1/admin/merchant-payments/branches failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load branch merchant integrations.", 500);
  }
});
