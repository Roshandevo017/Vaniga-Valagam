import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { resolveShippingQuote } from "@/lib/shop/shipping";
import {
  getShopOverviewForBusiness,
  getShopPermissionsForSession,
  updateStoreShippingSettings,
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
    return apiError("FORBIDDEN", "You do not have permission to view shipping settings.", 403);
  }

  try {
    const overview = await getShopOverviewForBusiness(session.business.id);
    return apiSuccess({
      shop: overview.shop,
      business: overview.business,
      branches: overview.branches,
      shippingConfig: overview.shop?.shippingConfig || null,
      permissions: perms,
    });
  } catch (err) {
    console.error("GET /api/v1/shop/shipping failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load shipping settings.", 500);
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
    return apiError("FORBIDDEN", "Only Business Owner or Admin can manage shipping settings.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const result = await updateStoreShippingSettings(session, body);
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
    console.error("PATCH /api/v1/shop/shipping failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to save shipping settings.", 500);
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
  if (!perms.canRead) {
    return apiError("FORBIDDEN", "You do not have permission to test shipping quotes.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const overview = await getShopOverviewForBusiness(session.business.id);
    const quote = resolveShippingQuote({
      shippingConfig: body?.shippingConfig || overview.shop?.shippingConfig,
      branches: overview.branches || [],
      pincode: body?.pincode || "",
      state: body?.state || "",
      orderSubtotal: Number(body?.orderSubtotal || 0),
      fulfillmentType: body?.fulfillmentType || "DELIVERY",
      shippingMethodId: body?.shippingMethodId || "",
      pickupBranchId: body?.pickupBranchId || "",
    });
    return apiSuccess({ quote });
  } catch (err) {
    console.error("POST /api/v1/shop/shipping quote test failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to calculate shipping quote.", 500);
  }
}
