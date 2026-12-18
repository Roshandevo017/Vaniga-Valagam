import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  getShopOverviewForBusiness,
  getShopPermissionsForSession,
  reorderStoreBanners,
  updateBannerCarouselSettings,
  upsertStoreBanner,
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
    return apiError("FORBIDDEN", "You do not have permission to view store banners.", 403);
  }

  try {
    const overview = await getShopOverviewForBusiness(session.business.id);
    return apiSuccess({
      banners: overview.shop?.banners || [],
      carouselSettings: overview.shop?.carouselSettings || null,
      permissions: perms,
    });
  } catch (err) {
    console.error("GET /api/v1/shop/banners failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load store banners.", 500);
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
    const result = await upsertStoreBanner(session, body);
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
    console.error("POST /api/v1/shop/banners failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to create store banner.", 500);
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
    return apiError("FORBIDDEN", "Only Business Owner or Admin can manage store banners.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const result = Array.isArray(body?.orderedIds)
      ? await reorderStoreBanners(session, body.orderedIds)
      : body?.carouselSettings
        ? await updateBannerCarouselSettings(session, body.carouselSettings)
        : await upsertStoreBanner(session, body);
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
    console.error("PATCH /api/v1/shop/banners failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update store banners.", 500);
  }
}
