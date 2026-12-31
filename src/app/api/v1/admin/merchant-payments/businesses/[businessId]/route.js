import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { getBusinessMerchantMonitoringDetail } from "@/lib/admin/merchantPaymentGovernance";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const GET = withApiTelemetry("MERCHANT_PAYMENTS", "/api/v1/admin/merchant-payments/businesses/[businessId]", async (_request, context) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  const { businessId } = await context.params;
  try {
    const res = await getBusinessMerchantMonitoringDetail(businessId);
    if (!res.ok) return apiError(res.code, res.message, res.status);
    return apiSuccess(res);
  } catch (err) {
    console.error("GET /api/v1/admin/merchant-payments/businesses/[businessId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load business merchant detail.", 500);
  }
});
