import { hasPermission, USER_ROLES } from "@/lib/auth/rbac";
import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { isValidUuid } from "@/lib/branch/service";
import {
  getBranchPaymentConfig,
  resolveEffectiveBranchPaymentConfig,
  updateBranchPaymentConfig,
} from "@/lib/payments/merchant/configStore";

function canManageBranchPayment(session, branchId) {
  const role = session?.user?.role;
  const perms = session?.user?.permissions || [];
  const allowed = new Set((session.authorizedBranches || []).map((b) => b.id));
  if (!allowed.has(branchId)) return false;
  return (
    role === USER_ROLES.BUSINESS_OWNER ||
    role === USER_ROLES.BUSINESS_ADMIN ||
    role === USER_ROLES.BRANCH_MANAGER ||
    hasPermission(perms, "business:write") ||
    hasPermission(perms, "branch:manage")
  );
}

export async function GET(_request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "Active business context required.", 403);
  }

  const { branchId } = await context.params;
  if (!isValidUuid(branchId)) {
    return apiError("VALIDATION_ERROR", "Invalid branch ID format.", 422);
  }

  const allowed = new Set((session.authorizedBranches || []).map((b) => b.id));
  if (!allowed.has(branchId)) {
    return apiError("FORBIDDEN", "You do not have access to this branch's payment configuration.", 403);
  }

  try {
    const [branch, effective] = await Promise.all([
      getBranchPaymentConfig(session.business.id, branchId, { includeSecrets: false }),
      resolveEffectiveBranchPaymentConfig(session.business.id, branchId, { includeSecrets: false }),
    ]);
    return apiSuccess({
      ...branch,
      effective,
      canManage: canManageBranchPayment(session, branchId),
    });
  } catch (err) {
    console.error("GET /api/v1/branches/[branchId]/payment-config failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to load branch payment configuration.", 503);
  }
}

export async function PUT(request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "Active business context required.", 403);
  }

  const { branchId } = await context.params;
  if (!isValidUuid(branchId)) {
    return apiError("VALIDATION_ERROR", "Invalid branch ID format.", 422);
  }
  if (!canManageBranchPayment(session, branchId)) {
    return apiError("FORBIDDEN", "You do not have permission to edit this branch's payment configuration.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const result = await updateBranchPaymentConfig(session, branchId, body);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    const effective = await resolveEffectiveBranchPaymentConfig(session.business.id, branchId, {
      includeSecrets: false,
    });
    return apiSuccess({ ...result, effective });
  } catch (err) {
    console.error("PUT /api/v1/branches/[branchId]/payment-config failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to update branch payment configuration.", 503);
  }
}
