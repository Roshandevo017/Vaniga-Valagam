import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { createRefundRequest, listRefundManagement } from "@/lib/admin/financialService";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const GET = withApiTelemetry("FINANCE", "/api/v1/admin/refunds", async (request) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  try {
    const { searchParams } = new URL(request.url);
    const data = await listRefundManagement({
      search: searchParams.get("q") || "",
      status: searchParams.get("status") || "ALL",
    });
    return apiSuccess(data);
  } catch (err) {
    console.error("GET /api/v1/admin/refunds failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load refunds.", 500);
  }
});

export const POST = withApiTelemetry("FINANCE", "/api/v1/admin/refunds", async (request) => {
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
    const res = await createRefundRequest(session, body);
    if (!res.ok) return apiError(res.code, res.message, res.status);
    return apiSuccess(res, 201);
  } catch (err) {
    console.error("POST /api/v1/admin/refunds failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to create refund request.", 500);
  }
});
