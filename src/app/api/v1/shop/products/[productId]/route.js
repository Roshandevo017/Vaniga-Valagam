import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  getShopPermissionsForSession,
  toggleShopProductPublish,
  updateStorefrontProduct,
} from "@/lib/shop/service";

export async function PATCH(request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }
  const perms = getShopPermissionsForSession(session);
  if (!perms.canManageCatalog) {
    return apiError("FORBIDDEN", "You do not have permission to publish products.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const { productId } = await context.params;
    const keys = body && typeof body === "object" ? Object.keys(body) : [];
    const isQuickToggle = keys.length === 1 && keys[0] === "isPublished";
    const result = isQuickToggle
      ? await toggleShopProductPublish(session, productId, body?.isPublished)
      : await updateStorefrontProduct(session, productId, body);
    if (!result.ok) {
      return apiError(
        result.code,
        result.message,
        result.status,
        result.fieldErrors ? { fieldErrors: result.fieldErrors } : undefined
      );
    }
    return apiSuccess(result.data);
  } catch (err) {
    console.error("PATCH /api/v1/shop/products/[productId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update storefront product.", 500);
  }
}
