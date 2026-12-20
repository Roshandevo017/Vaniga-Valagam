import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { listPlatformReviews } from "@/lib/admin/engagementService";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const GET = withApiTelemetry("ENGAGEMENT", "/api/v1/admin/reviews", async (request) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  try {
    const { searchParams } = new URL(request.url);
    return apiSuccess(await listPlatformReviews({ status: searchParams.get("status") || "ALL", businessId: searchParams.get("businessId") || "ALL" }));
  } catch (err) {
    console.error("GET /api/v1/admin/reviews failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load reviews.", 500);
  }
});
