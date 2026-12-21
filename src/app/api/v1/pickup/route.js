import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  getBusinessPickupOverview,
  getPickupPermissionsForSession,
  updateBusinessPickupSettings,
} from "@/lib/pickup/service";

export async function GET() {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  const perms = getPickupPermissionsForSession(session);
  if (!perms.canOperate) return apiError("FORBIDDEN", "Not authorized to view reservations.", 403);

  try {
    const data = await getBusinessPickupOverview(session.business.id);
    return apiSuccess({ ...data, permissions: perms });
  } catch (err) {
    console.error("GET /api/v1/pickup failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load store reservations.", 500);
  }
}

export async function PATCH(request) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  const perms = getPickupPermissionsForSession(session);
  if (!perms.isOwnerOrAdmin) {
    return apiError("FORBIDDEN", "Only Business Owner or Admin can update pickup settings.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const res = await updateBusinessPickupSettings(session, body);
    if (!res.ok) return apiError(res.code || "VALIDATION_ERROR", res.message, res.status || 422);
    return apiSuccess(res);
  } catch (err) {
    console.error("PATCH /api/v1/pickup failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to save pickup settings.", 500);
  }
}
