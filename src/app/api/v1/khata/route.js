import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  getKhataOverview,
  getKhataPermissionsForSession,
  updateKhataSettings,
} from "@/lib/khata/service";

export async function GET() {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  const perms = getKhataPermissionsForSession(session);
  if (!perms.canView) return apiError("FORBIDDEN", "You do not have permission to view Digital Khata.", 403);

  try {
    const overview = await getKhataOverview(session.business.id);
    return apiSuccess({ ...overview, permissions: perms });
  } catch (err) {
    console.error("GET /api/v1/khata failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load Digital Khata overview.", 500);
  }
}

export async function PATCH(request) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  const perms = getKhataPermissionsForSession(session);
  if (!perms.isOwnerOrAdmin) {
    return apiError("FORBIDDEN", "Only Business Owner or Admin can update Khata settings.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const res = await updateKhataSettings(session, body);
    if (!res.ok) return apiError(res.code || "VALIDATION_ERROR", res.message, res.status || 422);
    return apiSuccess(res);
  } catch (err) {
    console.error("PATCH /api/v1/khata failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update Khata settings.", 500);
  }
}
