import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  getShopPermissionsForSession,
  listStorefrontCouponsForBusiness,
  upsertStorefrontCoupon,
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
    return apiError("FORBIDDEN", "You do not have permission to view storefront coupons.", 403);
  }

  try {
    const data = await listStorefrontCouponsForBusiness(session.business.id);
    return apiSuccess({ ...data, permissions: perms });
  } catch (err) {
    console.error("GET /api/v1/shop/coupons failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load storefront coupons.", 500);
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
  if (!perms.canManageOffers) {
    return apiError("FORBIDDEN", "Only Business Owner or Admin can manage storefront coupons.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const result = await upsertStorefrontCoupon(session, body);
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
    console.error("POST /api/v1/shop/coupons failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to create storefront coupon.", 500);
  }
}
