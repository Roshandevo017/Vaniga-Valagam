import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { listPaymentGateways, updatePaymentGateway } from "@/lib/admin/financialService";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const GET = withApiTelemetry("FINANCE", "/api/v1/admin/gateways", async () => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  try {
    return apiSuccess(await listPaymentGateways());
  } catch (err) {
    console.error("GET /api/v1/admin/gateways failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load payment gateways.", 500);
  }
});

export const PATCH = withApiTelemetry("FINANCE", "/api/v1/admin/gateways", async (request) => {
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
    const res = await updatePaymentGateway(session, body);
    if (!res.ok) return apiError(res.code, res.message, res.status);
    return apiSuccess(res);
  } catch (err) {
    console.error("PATCH /api/v1/admin/gateways failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update payment gateway.", 500);
  }
});
