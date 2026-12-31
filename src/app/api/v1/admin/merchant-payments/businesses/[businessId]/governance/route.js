import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { updateBusinessIntegrationSuspension } from "@/lib/admin/merchantPaymentGovernance";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const PATCH = withApiTelemetry("MERCHANT_PAYMENTS", "/api/v1/admin/merchant-payments/businesses/[businessId]/governance", async (request, context) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  const { businessId } = await context.params;
  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const res = await updateBusinessIntegrationSuspension(session, businessId, body);
    if (!res.ok) return apiError(res.code, res.message, res.status);
    return apiSuccess(res);
  } catch (err) {
    console.error("PATCH /api/v1/admin/merchant-payments/businesses/[businessId]/governance failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update integration suspension state.", 500);
  }
});
