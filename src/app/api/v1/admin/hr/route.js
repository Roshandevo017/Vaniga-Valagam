import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { getSuperAdminHrOverview } from "@/lib/hr/service";

export async function GET() {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  try {
    return apiSuccess(await getSuperAdminHrOverview());
  } catch (err) {
    console.error("GET /api/v1/admin/hr failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load HR monitor.", 500);
  }
}
