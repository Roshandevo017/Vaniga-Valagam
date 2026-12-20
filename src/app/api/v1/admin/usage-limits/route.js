import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { getUsageAndLimitsOverview, updateUsageLimitsPolicy } from "@/lib/admin/saasConfigService";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const GET = withApiTelemetry("SAAS_CONFIG", "/api/v1/admin/usage-limits", async () => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  try { return apiSuccess(await getUsageAndLimitsOverview()); } catch (err) {
    console.error("GET /api/v1/admin/usage-limits failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load usage & limits.", 500);
  }
});

export const PATCH = withApiTelemetry("SAAS_CONFIG", "/api/v1/admin/usage-limits", async (request) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  let body;
  try { body = await request.json(); } catch { return apiError("INVALID_JSON", "Invalid JSON.", 400); }
  try {
    const res = await updateUsageLimitsPolicy(session, body);
    if (!res.ok) return apiError(res.code, res.message, res.status);
    return apiSuccess(res);
  } catch (err) {
    console.error("PATCH /api/v1/admin/usage-limits failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update usage policy.", 500);
  }
});
