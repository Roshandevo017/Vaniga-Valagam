import { apiError, apiSuccess, getServerSession, resolveEffectiveBranchScope } from "@/lib/auth/session";
import {
  getShopOverviewForBusiness,
  getShopPermissionsForSession,
  upsertOnlineShopSettings,
} from "@/lib/shop/service";

export async function GET() {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }
  const perms = getShopPermissionsForSession(session);
  if (!perms.canRead) {
    return apiError("FORBIDDEN", "You do not have permission to view Online Shop.", 403);
  }

  try {
    const overview = await getShopOverviewForBusiness(session.business.id);
    const scope = resolveEffectiveBranchScope(session);
    if (!scope.ok) return apiError(scope.code, scope.message, scope.status);
    if (scope.restrictToAuthorized) {
      overview.orders = overview.orders.filter(o => scope.authorizedBranchIds.includes(o.branchId));
      overview.branches = overview.branches.filter(b => scope.authorizedBranchIds.includes(b.id));
    }
    if (!perms.canManageOrders) overview.orders = [];
    return apiSuccess({ ...overview, permissions: perms });
  } catch (err) {
    console.error("GET /api/v1/shop failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load Online Shop.", 500);
  }
}

export async function POST(request) {
  return handleUpsert(request);
}

export async function PATCH(request) {
  return handleUpsert(request);
}

async function handleUpsert(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }
  const perms = getShopPermissionsForSession(session);
  if (!perms.canManageSettings) {
    return apiError("FORBIDDEN", "Only Business Owner or Admin can manage shop settings.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const result = await upsertOnlineShopSettings(session, body);
    if (!result.ok) {
      return apiError(
        result.code,
        result.message,
        result.status,
        result.fieldErrors ? { fieldErrors: result.fieldErrors } : undefined
      );
    }
    return apiSuccess({ ...result.data, permissions: perms }, result.status);
  } catch (err) {
    console.error("Save /api/v1/shop failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to save Online Shop settings.", 500);
  }
}
