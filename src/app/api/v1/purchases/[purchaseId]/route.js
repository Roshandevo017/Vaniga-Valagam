import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { isValidUuid } from "@/lib/branch/service";
import {
  canAccessPurchaseForSession,
  getPurchaseOrderDetail,
  getPurchasePermissionsForSession,
  transitionPurchaseStatus,
} from "@/lib/purchase/service";

export async function GET(_request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getPurchasePermissionsForSession(session);
  if (!perms.canRead) {
    return apiError("FORBIDDEN", "You do not have permission to view purchase orders.", 403);
  }

  const { purchaseId } = await context.params;
  if (!isValidUuid(purchaseId)) {
    return apiError("VALIDATION_ERROR", "Invalid purchase order ID format.", 422);
  }

  try {
    const detail = await getPurchaseOrderDetail(purchaseId);
    if (!detail) {
      return apiError("NOT_FOUND", "Purchase order not found.", 404);
    }
    if (!canAccessPurchaseForSession(session, detail.order)) {
      return apiError("FORBIDDEN", "You do not have access to this purchase order.", 403);
    }
    return apiSuccess({ ...detail, permissions: perms });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to load purchase order details.", 503);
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

  const perms = getPurchasePermissionsForSession(session);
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

  const action = String(body?.action || "").trim().toUpperCase();
  if (!["SUBMIT", "APPROVE", "CANCEL"].includes(action)) {
    return apiError("VALIDATION_ERROR", "Action must be SUBMIT, APPROVE, or CANCEL.", 422);
  }

  if (action === "APPROVE" && !perms.canApprove) {
    return apiError("FORBIDDEN", "You do not have permission to approve purchase orders.", 403);
  }
  if (action !== "APPROVE" && !perms.canSubmit) {
    return apiError("FORBIDDEN", "You do not have permission to update purchase orders.", 403);
  }

  try {
    const existing = await getPurchaseOrderDetail(purchaseId);
    if (!existing) {
      return apiError("NOT_FOUND", "Purchase order not found.", 404);
    }
    if (!canAccessPurchaseForSession(session, existing.order)) {
      return apiError("FORBIDDEN", "You do not have access to this purchase order.", 403);
    }

    const result = await transitionPurchaseStatus(session, purchaseId, action);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess({ ...result.detail, permissions: perms });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to update purchase order.", 503);
  }
}
