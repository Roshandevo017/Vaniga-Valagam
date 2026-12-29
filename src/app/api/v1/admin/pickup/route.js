import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import {
  getSuperAdminPickupOverview,
  updateGlobalPickupPolicy,
} from "@/lib/pickup/service";

export async function GET() {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    return apiSuccess(await getSuperAdminPickupOverview());
  } catch (err) {
    console.error("GET /api/v1/admin/pickup failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load pickup reservation monitor.", 500);
  }
}

export async function PATCH(request) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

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
