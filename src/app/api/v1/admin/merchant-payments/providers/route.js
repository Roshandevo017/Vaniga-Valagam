import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import {
  getProviderGovernanceCatalog,
  updateGlobalProviderGovernance,
} from "@/lib/admin/merchantPaymentGovernance";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const GET = withApiTelemetry("MERCHANT_PAYMENTS", "/api/v1/admin/merchant-payments/providers", async () => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  try {
    return apiSuccess(await getProviderGovernanceCatalog());
  } catch (err) {
    console.error("GET /api/v1/admin/merchant-payments/providers failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load merchant payment providers.", 500);
  }
});

export const PATCH = withApiTelemetry("MERCHANT_PAYMENTS", "/api/v1/admin/merchant-payments/providers", async (request) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const res = await updateGlobalProviderGovernance(session, body);
    if (!res.ok) return apiError(res.code, res.message, res.status);
    return apiSuccess(res);
  } catch (err) {
    console.error("PATCH /api/v1/admin/merchant-payments/providers failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update provider governance.", 500);
  }
});
