import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { USER_ROLES } from "@/lib/auth/rbac";
import { updateGlobalAiConfig } from "@/lib/ai/config";
import { getSuperAdminAiOverview } from "@/lib/ai/intelligence";

export async function GET() {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (session.user?.role !== USER_ROLES.SUPER_ADMIN) {
    return apiError("FORBIDDEN", "Super Admin access required.", 403);
  }
  try {
    return apiSuccess(await getSuperAdminAiOverview());
  } catch (err) {
    console.error("GET /api/v1/admin/ai failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load AI usage monitor.", 500);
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
    return apiError("INVALID_JSON", "Invalid JSON.", 400);
  }
  try {
    const res = await updateGlobalAiConfig(session, body);
    if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
    return apiSuccess(res);
  } catch (err) {
    console.error("PATCH /api/v1/admin/ai failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to save AI provider config.", 500);
  }
}
