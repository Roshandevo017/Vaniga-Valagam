import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { USER_ROLES } from "@/lib/auth/rbac";
import {
  getSuperAdminPickupOverview,
  updateGlobalPickupPolicy,
} from "@/lib/pickup/service";

export async function GET() {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (session.user?.role !== USER_ROLES.SUPER_ADMIN) {
    return apiError("FORBIDDEN", "Super Admin access required.", 403);
  }

  try {
    return apiSuccess(await getSuperAdminPickupOverview());
  } catch (err) {
    console.error("GET /api/v1/admin/pickup failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load pickup reservation monitor.", 500);
  }
}

export async function PATCH(request) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (session.user?.role !== USER_ROLES.SUPER_ADMIN) {
    return apiError("FORBIDDEN", "Super Admin access required.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const result = await updateGlobalPickupPolicy(session, body);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess(result);
  } catch (err) {
    console.error("PATCH /api/v1/admin/pickup failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to save pickup policy.", 500);
  }
}
