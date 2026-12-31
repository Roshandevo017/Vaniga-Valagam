import { apiError, apiSuccess, getServerSession, resolveEffectiveBranchScope } from "@/lib/auth/session";
import { invalidateBusinessIntelligenceCache } from "@/lib/ai/intelligence";
import {
  createSaleOrder,
  getPosPermissionsForSession,
  listPosBootstrapAndSales,
  validateSaleCreatePayload,
} from "@/lib/pos/service";

export async function GET(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getPosPermissionsForSession(session);
  if (!perms.canSell) {
    return apiError("FORBIDDEN", "You do not have permission to access POS & Sales.", 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const scope = resolveEffectiveBranchScope(session, searchParams.get("branchId"));
    if (!scope.ok) {
      return apiError(scope.code, scope.message, scope.status);
    }
    const result = await listPosBootstrapAndSales(session.business.id, {
      search: searchParams.get("q") || "",
      status: searchParams.get("status") || "ALL",
      restrictToAuthorized: scope.restrictToAuthorized,
      authorizedBranchIds: scope.authorizedBranchIds,
    });

    return apiSuccess({ ...result, permissions: perms });
  } catch (err) {
    console.error("GET /api/v1/sales failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to load POS & Sales data.", 503);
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

  const perms = getPosPermissionsForSession(session);
  if (!perms.canSell) {
    return apiError("FORBIDDEN", "You do not have permission to process sales.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const validation = validateSaleCreatePayload(body);
  if (!validation.valid) {
    return apiError("VALIDATION_ERROR", validation.message, 422);
  }

  const allowed = new Set((session.authorizedBranches || []).map((b) => b.id));
  if (!allowed.has(validation.data.branchId)) {
    return apiError(
      "FORBIDDEN",
      "You can only process sales for an authorized branch in your business.",
      403
    );
  }

  try {
    const result = await createSaleOrder(session, validation.data);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    invalidateBusinessIntelligenceCache(session.business.id);
    return apiSuccess({ ...result.detail, permissions: perms }, 201);
  } catch (err) {
    console.error("POST /api/v1/sales failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to process sale.", 503);
  }
}
