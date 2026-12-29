import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { getSuperAdminB2bOverview } from "@/lib/b2b/service";

export async function GET() {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  try {
    return apiSuccess(await getSuperAdminB2bOverview());
  } catch (err) {
    console.error("GET /api/v1/admin/b2b failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load B2B monitor.", 500);
  }
}
