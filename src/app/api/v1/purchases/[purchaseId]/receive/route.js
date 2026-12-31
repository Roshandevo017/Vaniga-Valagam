import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { invalidateBusinessIntelligenceCache } from "@/lib/ai/intelligence";
import { isValidUuid } from "@/lib/branch/service";
import {
  canAccessPurchaseForSession,
  getPurchaseOrderDetail,
  getPurchasePermissionsForSession,
  receivePurchaseStock,
} from "@/lib/purchase/service";

export async function POST(request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getPurchasePermissionsForSession(session);
  if (!perms.canReceive) {
    return apiError("FORBIDDEN", "You do not have permission to receive purchase stock.", 403);
  }

  const { purchaseId } = await context.params;
  if (!isValidUuid(purchaseId)) {
    return apiError("VALIDATION_ERROR", "Invalid purchase order ID format.", 422);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const existing = await getPurchaseOrderDetail(purchaseId);
    if (!existing) {
      return apiError("NOT_FOUND", "Purchase order not found.", 404);
    }
    if (!canAccessPurchaseForSession(session, existing.order)) {
      return apiError("FORBIDDEN", "You do not have access to this purchase order.", 403);
    }

    const result = await receivePurchaseStock(session, purchaseId, body);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    invalidateBusinessIntelligenceCache(session.business.id);
    return apiSuccess({ ...result.detail, permissions: perms }, 201);
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to receive purchase stock.", 503);
  }
}
