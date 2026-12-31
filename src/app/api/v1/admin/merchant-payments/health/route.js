import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { getMerchantWebhookAndApiHealth } from "@/lib/admin/merchantPaymentGovernance";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const GET = withApiTelemetry("MERCHANT_PAYMENTS", "/api/v1/admin/merchant-payments/health", async (request) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const { searchParams } = new URL(request.url);
    const data = await getMerchantWebhookAndApiHealth({
      fromDate: searchParams.get("fromDate") || "",
      toDate: searchParams.get("toDate") || "",
      provider: searchParams.get("provider") || "ALL",
      limit: Number(searchParams.get("limit") || 100),
    });
    return apiSuccess(data);
  } catch (err) {
    console.error("GET /api/v1/admin/merchant-payments/health failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load webhook and API health.", 500);
  }
});
