import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  getShopPermissionsForSession,
  updateOnlineOrderPaymentStatus,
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
  if (!perms.canManagePayments && !perms.canApproveRefunds) {
    return apiError("FORBIDDEN", "You do not have permission to update payment status.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const { saleId } = await context.params;
    const result = await updateOnlineOrderPaymentStatus(session, saleId, body);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess(result.data, result.status);
  } catch (err) {
    console.error("PATCH /api/v1/shop/payments/[saleId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update order payment status.", 500);
  }
}
