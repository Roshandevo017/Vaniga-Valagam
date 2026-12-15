import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { isValidUuid } from "@/lib/branch/service";
import {
  canAccessSaleForSession,
  getPosPermissionsForSession,
  getSaleOrderDetail,
  processSaleReturn,
} from "@/lib/pos/service";

export async function POST(request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getPosPermissionsForSession(session);
  if (!perms.canRefund) {
    return apiError("FORBIDDEN", "Only managers or owners can process sales returns and refunds.", 403);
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
      return apiError("FORBIDDEN", "You do not have access to process returns for this sale.", 403);
    }
    if (existing.sale.transactionType === "ONLINE_SHOP") {
      return apiError("ONLINE_RETURN_WORKFLOW_REQUIRED", "Use Online Store returns for approval and mock refunds.", 409);
    }

    const result = await processSaleReturn(session, saleId, body);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess({ ...result.detail, permissions: perms }, 201);
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to process sale return.", 503);
  }
}
