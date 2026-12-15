import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { getPlatformBaseUrl } from "@/lib/shop/seo";
import {
  getShopOverviewForBusiness,
  getShopPermissionsForSession,
  updateStoreSeoSettings,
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
    return apiError("FORBIDDEN", "You do not have permission to view storefront SEO settings.", 403);
  }

  try {
    const overview = await getShopOverviewForBusiness(session.business.id);
    return apiSuccess({
      shop: overview.shop,
      seoConfig: overview.shop?.seoConfig || null,
      platformBaseUrl: getPlatformBaseUrl(),
      permissions: perms,
    });
  } catch (err) {
    console.error("GET /api/v1/shop/seo failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load storefront SEO settings.", 500);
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
  if (!perms.canManageSettings) {
    return apiError("FORBIDDEN", "Only Business Owner or Admin can manage storefront SEO.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const result = await updateStoreSeoSettings(session, body);
    if (!result.ok) {
      return apiError(
        result.code,
        result.message,
        result.status,
        result.fieldErrors ? { fieldErrors: result.fieldErrors } : undefined
      );
    }
    return apiSuccess({ ...result.data, permissions: perms }, result.status);
  } catch (err) {
    console.error("PATCH /api/v1/shop/seo failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to save storefront SEO settings.", 500);
  }
}
