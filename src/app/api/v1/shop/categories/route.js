import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  getShopPermissionsForSession,
  listStorefrontCategoriesForBusiness,
  reorderStorefrontCategories,
  upsertStorefrontCategory,
} from "@/lib/shop/service";

export async function GET() {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }
  const perms = getShopPermissionsForSession(session);
  if (!perms.canRead) {
    return apiError("FORBIDDEN", "You do not have permission to view storefront categories.", 403);
  }

  try {
    const data = await listStorefrontCategoriesForBusiness(session.business.id);
    return apiSuccess({ ...data, permissions: perms });
  } catch (err) {
    console.error("GET /api/v1/shop/categories failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load storefront categories.", 500);
  }
}

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }
  const perms = getShopPermissionsForSession(session);
  if (!perms.canManageCategories) {
    return apiError("FORBIDDEN", "You do not have permission to manage storefront categories.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const result = await upsertStorefrontCategory(session, body);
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
    console.error("POST /api/v1/shop/categories failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to create storefront category.", 500);
  }
}

export async function PATCH(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }
  const perms = getShopPermissionsForSession(session);
  if (!perms.canManageCategories) {
    return apiError("FORBIDDEN", "You do not have permission to reorder storefront categories.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const result = await reorderStorefrontCategories(session, body?.orderedIds);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess(result.data, result.status);
  } catch (err) {
    console.error("PATCH /api/v1/shop/categories failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to reorder storefront categories.", 500);
  }
}
