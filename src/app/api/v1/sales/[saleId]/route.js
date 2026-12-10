import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { isValidUuid } from "@/lib/branch/service";
import {
  canAccessSaleForSession,
  getPosPermissionsForSession,
  getSaleOrderDetail,
  updatePendingSaleStatus,
} from "@/lib/pos/service";

export async function GET(_request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getPosPermissionsForSession(session);
  if (!perms.canSell) {
    return apiError("FORBIDDEN", "You do not have permission to view sales.", 403);
  }

  const { saleId } = await context.params;
  if (!isValidUuid(saleId)) {
    return apiError("VALIDATION_ERROR", "Invalid sale ID format.", 422);
  }

  try {
    const detail = await getSaleOrderDetail(saleId);
    if (!detail) {
      return apiError("NOT_FOUND", "Sale not found.", 404);
    }
    if (!canAccessSaleForSession(session, detail.sale)) {
      return apiError("FORBIDDEN", "You do not have access to this sale.", 403);
    }
    return apiSuccess({ ...detail, permissions: perms });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to load sale details.", 503);
  }
}

export async function PATCH(request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getPosPermissionsForSession(session);
  if (!perms.canSell) {
    return apiError("FORBIDDEN", "You do not have permission to update sales.", 403);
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

  const action = String(body?.action || "").trim().toUpperCase();
  if (action === "CANCEL" && !perms.canRefund) {
    return apiError("FORBIDDEN", "Only managers or owners can cancel sales.", 403);
  }

  try {
    const existing = await getSaleOrderDetail(saleId);
    if (!existing) {
      return apiError("NOT_FOUND", "Sale not found.", 404);
    }
    if (!canAccessSaleForSession(session, existing.sale)) {
      return apiError("FORBIDDEN", "You do not have access to modify this sale.", 403);
    }

    const result = await updatePendingSaleStatus(session, saleId, body);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess({ ...result.detail, permissions: perms });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to update sale.", 503);
  }
}
