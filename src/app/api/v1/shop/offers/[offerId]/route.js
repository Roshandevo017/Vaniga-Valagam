import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  deleteStorefrontOffer,
  getShopPermissionsForSession,
  upsertStorefrontOffer,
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
  if (!perms.canManageOffers) {
    return apiError("FORBIDDEN", "Only Business Owner or Admin can update storefront offers.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const { offerId } = await params;
    const result = await upsertStorefrontOffer(session, body, offerId);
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
    console.error("PATCH /api/v1/shop/offers/[offerId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update storefront offer.", 500);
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
  if (!perms.canManageOffers) {
    return apiError("FORBIDDEN", "Only Business Owner or Admin can delete storefront offers.", 403);
  }

  try {
    const { offerId } = await params;
    const result = await deleteStorefrontOffer(session, offerId);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess(result.data, result.status);
  } catch (err) {
    console.error("DELETE /api/v1/shop/offers/[offerId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to delete storefront offer.", 500);
  }
}
