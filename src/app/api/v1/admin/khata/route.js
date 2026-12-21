import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { USER_ROLES } from "@/lib/auth/rbac";
import { getSuperAdminKhataOverview } from "@/lib/khata/service";

export async function GET() {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (session.user?.role !== USER_ROLES.SUPER_ADMIN) {
    return apiError("FORBIDDEN", "Super Admin access required.", 403);
  }

  try {
    const data = await getSuperAdminKhataOverview();
    return apiSuccess(data);
  } catch (err) {
    console.error("GET /api/v1/admin/khata failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load Khata platform analytics.", 500);
  }
}
