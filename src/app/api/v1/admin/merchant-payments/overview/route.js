import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { getMerchantPaymentOverview } from "@/lib/admin/merchantPaymentGovernance";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const GET = withApiTelemetry("MERCHANT_PAYMENTS", "/api/v1/admin/merchant-payments/overview", async () => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  try {
    return apiSuccess(await getMerchantPaymentOverview());
  } catch (err) {
    console.error("GET /api/v1/admin/merchant-payments/overview failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load merchant payment overview.", 500);
  }
});
