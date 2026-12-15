import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  deleteStorefrontCategory,
  getShopPermissionsForSession,
  upsertStorefrontCategory,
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
  if (!perms.canManageCategories) {
    return apiError("FORBIDDEN", "You do not have permission to update storefront categories.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const { categoryId } = await params;
    const result = await upsertStorefrontCategory(session, body, categoryId);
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
    console.error("PATCH /api/v1/shop/categories/[categoryId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update storefront category.", 500);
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
  if (!perms.canManageCategories) {
    return apiError("FORBIDDEN", "You do not have permission to delete storefront categories.", 403);
  }

  try {
    const { categoryId } = await params;
    const result = await deleteStorefrontCategory(session, categoryId);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess(result.data, result.status);
  } catch (err) {
    console.error("DELETE /api/v1/shop/categories/[categoryId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to delete storefront category.", 500);
  }
}
