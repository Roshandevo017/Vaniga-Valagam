import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { USER_ROLES } from "@/lib/auth/rbac";
import { getSuperAdminHrOverview } from "@/lib/hr/service";

export async function GET() {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (session.user?.role !== USER_ROLES.SUPER_ADMIN) {
    return apiError("FORBIDDEN", "Super Admin access required.", 403);
  }
  try {
    return apiSuccess(await getSuperAdminHrOverview());
  } catch (err) {
    console.error("GET /api/v1/admin/hr failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load HR monitor.", 500);
  }
}
