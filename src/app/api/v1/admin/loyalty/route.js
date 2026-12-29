import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { getSuperAdminRewardsOverview } from "@/lib/loyalty/rewards";

export async function GET() {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    return apiSuccess(await getSuperAdminRewardsOverview());
  } catch (err) {
    console.error("GET /api/v1/admin/loyalty failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load loyalty platform analytics.", 500);
  }
}
