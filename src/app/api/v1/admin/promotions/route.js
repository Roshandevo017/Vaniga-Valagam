import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { createPlatformPromotion, listPlatformPromotions } from "@/lib/admin/engagementService";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const GET = withApiTelemetry("ENGAGEMENT", "/api/v1/admin/promotions", async () => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  try { return apiSuccess(await listPlatformPromotions()); } catch (err) {
    console.error("GET /api/v1/admin/promotions failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load promotions.", 500);
  }
});

export const POST = withApiTelemetry("ENGAGEMENT", "/api/v1/admin/promotions", async (request) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  let body;
  try { body = await request.json(); } catch { return apiError("INVALID_JSON", "Invalid JSON.", 400); }
  try {
    const res = await createPlatformPromotion(session, body);
    if (!res.ok) return apiError(res.code, res.message, res.status);
    return apiSuccess(res, 201);
  } catch (err) {
    console.error("POST /api/v1/admin/promotions failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to create promotion.", 500);
  }
});
