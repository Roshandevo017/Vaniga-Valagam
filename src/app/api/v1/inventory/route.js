import { apiError, apiSuccess, getServerSession, resolveEffectiveBranchScope } from "@/lib/auth/session";
import {
  getInventoryPermissionsForSession,
  listInventoryOverview,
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
    return apiError("FORBIDDEN", "You do not have permission to view inventory.", 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const scope = resolveEffectiveBranchScope(session, searchParams.get("branchId"));
    if (!scope.ok) {
      return apiError(scope.code, scope.message, scope.status);
    }
    const result = await listInventoryOverview(session.business.id, {
      search: searchParams.get("q") || "",
      branchId: scope.branchId || "all",
      lowStockOnly: searchParams.get("lowStockOnly") === "true",
      restrictToAuthorized: scope.restrictToAuthorized,
      authorizedBranchIds: scope.authorizedBranchIds,
    });

    return apiSuccess({
      ...result,
      permissions: perms,
    });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to load inventory overview.", 503);
  }
}
