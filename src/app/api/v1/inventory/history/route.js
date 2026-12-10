import { apiError, apiSuccess, getServerSession, resolveEffectiveBranchScope } from "@/lib/auth/session";
import {
  getInventoryPermissionsForSession,
  listStockMovements,
} from "@/lib/inventory/service";

export async function GET(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getInventoryPermissionsForSession(session);
  if (!perms.canRead) {
    return apiError("FORBIDDEN", "You do not have permission to view inventory history.", 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const scope = resolveEffectiveBranchScope(session, searchParams.get("branchId"));
    if (!scope.ok) {
      return apiError(scope.code, scope.message, scope.status);
    }
    const result = await listStockMovements(session.business.id, {
      branchId: scope.branchId || "all",
      movementType: searchParams.get("movementType") || "ALL",
      page: searchParams.get("page") || 1,
      pageSize: searchParams.get("pageSize") || 15,
      restrictToAuthorized: scope.restrictToAuthorized,
      authorizedBranchIds: scope.authorizedBranchIds,
    });

    return apiSuccess(result);
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to load inventory movement history.", 503);
  }
}
