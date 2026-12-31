import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { invalidateBusinessIntelligenceCache } from "@/lib/ai/intelligence";
import {
  getInventoryPermissionsForSession,
  recordStockAdjustment,
  validateAdjustmentPayload,
} from "@/lib/inventory/service";

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getInventoryPermissionsForSession(session);
  if (!perms.canWrite) {
    return apiError("FORBIDDEN", "You do not have permission to adjust inventory.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const validation = validateAdjustmentPayload(body);
  if (!validation.valid) {
    return apiError("VALIDATION_ERROR", validation.message, 422);
  }

  if (!perms.isBusinessWide) {
    const allowed = new Set((session.authorizedBranches || []).map((b) => b.id));
    if (!allowed.has(validation.data.branchId)) {
      return apiError(
        "FORBIDDEN",
        "You can only adjust stock in your authorized branch.",
        403
      );
    }
  }

  try {
    const result = await recordStockAdjustment(session, validation.data);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    invalidateBusinessIntelligenceCache(session.business.id);
    return apiSuccess({ item: result.item }, 201);
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to record stock adjustment.", 503);
  }
}
