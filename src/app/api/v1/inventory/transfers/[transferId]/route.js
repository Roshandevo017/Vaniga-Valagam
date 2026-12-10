import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { isValidUuid } from "@/lib/branch/service";
import {
  getInventoryPermissionsForSession,
  processStockTransferAction,
} from "@/lib/inventory/service";

export async function PATCH(request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getInventoryPermissionsForSession(session);
  if (!perms.canWrite) {
    return apiError("FORBIDDEN", "You do not have permission to confirm or cancel transfers.", 403);
  }

  const { transferId } = await context.params;
  if (!isValidUuid(transferId)) {
    return apiError("VALIDATION_ERROR", "Invalid transfer ID format.", 422);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const action = String(body?.action || "").trim().toUpperCase();
  if (!["CONFIRM", "CANCEL"].includes(action)) {
    return apiError("VALIDATION_ERROR", "Action must be CONFIRM or CANCEL.", 422);
  }

  try {
    const result = await processStockTransferAction(session, transferId, action);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess({ transfer: result.transfer });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to update stock transfer.", 503);
  }
}
