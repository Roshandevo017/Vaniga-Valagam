import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { moderatePlatformReview } from "@/lib/admin/engagementService";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const PATCH = withApiTelemetry("ENGAGEMENT", "/api/v1/admin/reviews/[reviewId]", async (request, context) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  let body;
  try { body = await request.json(); } catch { return apiError("INVALID_JSON", "Invalid JSON.", 400); }
  try {
    const { reviewId } = await context.params;
    const res = await moderatePlatformReview(session, reviewId, body);
    if (!res.ok) return apiError(res.code, res.message, res.status);
    return apiSuccess(res);
  } catch (err) {
    console.error("PATCH /api/v1/admin/reviews/[reviewId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to moderate review.", 500);
  }
});
