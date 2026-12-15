import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  deleteStoreBanner,
  getShopPermissionsForSession,
  upsertStoreBanner,
} from "@/lib/shop/service";

export async function PATCH(request, { params }) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }
  const perms = getShopPermissionsForSession(session);
  if (!perms.canManageSettings) {
    return apiError("FORBIDDEN", "Only Business Owner or Admin can manage store banners.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const { bannerId } = await params;
    const result = await upsertStoreBanner(session, body, bannerId);
    if (!result.ok) {
      return apiError(
        result.code,
        result.message,
        result.status,
        result.fieldErrors ? { fieldErrors: result.fieldErrors } : undefined
      );
    }
    return apiSuccess(result.data, result.status);
  } catch (err) {
    console.error("PATCH /api/v1/shop/banners/[bannerId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update store banner.", 500);
  }
}

export async function DELETE(_request, { params }) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }
  const perms = getShopPermissionsForSession(session);
  if (!perms.canManageSettings) {
    return apiError("FORBIDDEN", "Only Business Owner or Admin can delete store banners.", 403);
  }

  try {
    const { bannerId } = await params;
    const result = await deleteStoreBanner(session, bannerId);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess(result.data, result.status);
  } catch (err) {
    console.error("DELETE /api/v1/shop/banners/[bannerId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to delete store banner.", 500);
  }
}
