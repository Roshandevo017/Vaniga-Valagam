import { apiError, apiSuccess, getServerSession, resolveEffectiveBranchScope } from "@/lib/auth/session";
import { invalidateBusinessIntelligenceCache } from "@/lib/ai/intelligence";
import {
  createPurchaseOrder,
  getPurchasePermissionsForSession,
  listPurchasesForBusiness,
  validatePurchaseCreatePayload,
} from "@/lib/purchase/service";

export async function GET(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getPurchasePermissionsForSession(session);
  if (!perms.canRead) {
    return apiError("FORBIDDEN", "You do not have permission to view purchases.", 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const scope = resolveEffectiveBranchScope(session, searchParams.get("branchId"));
    if (!scope.ok) {
      return apiError(scope.code, scope.message, scope.status);
    }
    const result = await listPurchasesForBusiness(session.business.id, {
      search: searchParams.get("q") || "",
      status: searchParams.get("status") || "ALL",
      paymentStatus: searchParams.get("paymentStatus") || "ALL",
      branchId: scope.branchId || "all",
      restrictToAuthorized: scope.restrictToAuthorized,
      authorizedBranchIds: scope.authorizedBranchIds,
    });

    return apiSuccess({ ...result, permissions: perms });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to load purchase orders.", 503);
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

  const perms = getPurchasePermissionsForSession(session);
  if (!perms.canCreate) {
    return apiError("FORBIDDEN", "You do not have permission to create purchase orders.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const validation = validatePurchaseCreatePayload(body);
  if (!validation.valid) {
    return apiError("VALIDATION_ERROR", validation.message, 422);
  }

  if (!perms.isBusinessWide) {
    const allowed = new Set((session.authorizedBranches || []).map((b) => b.id));
    if (!allowed.has(validation.data.branchId)) {
      return apiError(
        "FORBIDDEN",
        "You can only create purchase orders for your authorized branch.",
        403
      );
    }
  }

  try {
    const created = await createPurchaseOrder(session, validation.data);
    if (!created.ok) {
      return apiError(created.code, created.message, created.status);
    }
    invalidateBusinessIntelligenceCache(session.business.id);
    return apiSuccess({ ...created.detail, permissions: perms }, 201);
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to create purchase order.", 503);
  }
}
