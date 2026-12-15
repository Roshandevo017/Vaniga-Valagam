import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { getShopPermissionsForSession, updateOnlineOrderFulfillment } from "@/lib/shop/service";
import { readOnlineOrder, updateOnlineOrderNotes, assignOnlineOrderBranch } from "@/lib/shop/order-details";
import { isValidUuid } from "@/lib/branch/service";

export async function GET(request, context) {
  try {
    const session = await getServerSession();
    const { saleId } = await context.params;
    if (!isValidUuid(saleId)) return apiError("VALIDATION_ERROR", "Invalid order ID.", 422);
    return apiSuccess(await readOnlineOrder(session, saleId));
  } catch (error) { return apiError("ORDER_ERROR", error.status ? error.message : "Unable to load order.", error.status || 503); }
}

export async function PATCH(request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }
  const perms = getShopPermissionsForSession(session);
  if (!perms.canManageOrders) {
    return apiError("FORBIDDEN", "You do not have permission to update order fulfillment.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const { saleId } = await context.params;
    if (!isValidUuid(saleId)) return apiError("VALIDATION_ERROR", "Invalid order ID.", 422);
    if (body?.branchId && !isValidUuid(body.branchId)) return apiError("VALIDATION_ERROR", "Invalid branch ID.", 422);
    const result = body?.branchId ? await assignOnlineOrderBranch(session, saleId, body.branchId) : body?.notes !== undefined ? await updateOnlineOrderNotes(session, saleId, body.notes) : await updateOnlineOrderFulfillment(session, saleId, body?.fulfillmentStatus);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess(result.data);
  } catch (err) {
    console.error("PATCH /api/v1/shop/orders/[saleId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update order fulfillment.", 500);
  }
}
