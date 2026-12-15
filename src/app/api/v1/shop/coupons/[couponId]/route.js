import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  deleteStorefrontCoupon,
  getShopPermissionsForSession,
  upsertStorefrontCoupon,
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
    return apiError("FORBIDDEN", "Only Business Owner or Admin can update storefront coupons.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const { couponId } = await params;
    const result = await upsertStorefrontCoupon(session, body, couponId);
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
    console.error("PATCH /api/v1/shop/coupons/[couponId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update storefront coupon.", 500);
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
    return apiError("FORBIDDEN", "Only Business Owner or Admin can delete storefront coupons.", 403);
  }

  try {
    const { couponId } = await params;
    const result = await deleteStorefrontCoupon(session, couponId);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess(result.data, result.status);
  } catch (err) {
    console.error("DELETE /api/v1/shop/coupons/[couponId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to delete storefront coupon.", 500);
  }
}
