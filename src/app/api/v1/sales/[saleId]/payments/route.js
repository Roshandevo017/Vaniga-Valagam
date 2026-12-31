import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { isValidUuid } from "@/lib/branch/service";
import {
  canAccessSaleForSession,
  getPosPermissionsForSession,
  getSaleOrderDetail,
  recordAdditionalSalePayment,
} from "@/lib/pos/service";

export async function POST(request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "Active business context required.", 403);
  }

  const perms = getPosPermissionsForSession(session);
  if (!perms.canSell) {
    return apiError("FORBIDDEN", "You do not have permission to record payments.", 403);
  }

  const { saleId } = await context.params;
  if (!isValidUuid(saleId)) {
    return apiError("VALIDATION_ERROR", "Invalid sale ID format.", 422);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const existing = await getSaleOrderDetail(saleId);
    if (!existing) {
      return apiError("NOT_FOUND", "Sale not found.", 404);
    }
    if (!canAccessSaleForSession(session, existing.sale)) {
      return apiError("FORBIDDEN", "You do not have access to record payments for this sale.", 403);
    }

    const result = await recordAdditionalSalePayment(session, saleId, body);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess({ ...result.detail, permissions: perms }, 201);
  } catch (err) {
    console.error("POST /api/v1/sales/[saleId]/payments failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to record payment.", 503);
  }
}
