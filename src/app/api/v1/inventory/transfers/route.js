import { apiError, apiSuccess, getServerSession, resolveEffectiveBranchScope } from "@/lib/auth/session";
import {
  createStockTransfer,
  getInventoryPermissionsForSession,
  listStockTransfers,
  validateTransferPayload,
} from "@/lib/inventory/service";

export async function GET() {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getInventoryPermissionsForSession(session);
  if (!perms.canRead) {
    return apiError("FORBIDDEN", "You do not have permission to view stock transfers.", 403);
  }

  try {
    const scope = resolveEffectiveBranchScope(session);
    const transfers = await listStockTransfers(session.business.id, {
      restrictToAuthorized: scope.restrictToAuthorized,
      authorizedBranchIds: scope.authorizedBranchIds,
    });
    return apiSuccess({ transfers, permissions: perms });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to load stock transfers.", 503);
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

  const perms = getInventoryPermissionsForSession(session);
  if (!perms.canWrite) {
    return apiError("FORBIDDEN", "You do not have permission to create stock transfers.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const validation = validateTransferPayload(body);
  if (!validation.valid) {
    return apiError("VALIDATION_ERROR", validation.message, 422);
  }

  if (!perms.isBusinessWide) {
    const allowed = new Set((session.authorizedBranches || []).map((b) => b.id));
    if (!allowed.has(validation.data.sourceBranchId)) {
      return apiError(
        "FORBIDDEN",
        "You can only initiate transfers from your authorized branch.",
        403
      );
    }
  }

  try {
    const result = await createStockTransfer(session, validation.data);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess({ transfer: result.transfer }, 201);
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to create stock transfer.", 503);
  }
}
