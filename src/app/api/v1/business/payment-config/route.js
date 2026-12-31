import { hasPermission, USER_ROLES } from "@/lib/auth/rbac";
import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  getBusinessPaymentConfig,
  resolveEffectiveBranchPaymentConfig,
  updateBusinessPaymentConfig,
} from "@/lib/payments/merchant/configStore";

function canManagePaymentConfig(session) {
  const role = session?.user?.role;
  const perms = session?.user?.permissions || [];
  return (
    role === USER_ROLES.BUSINESS_OWNER ||
    role === USER_ROLES.BUSINESS_ADMIN ||
    hasPermission(perms, "business:write") ||
    hasPermission(perms, "store:payments:manage")
  );
}

export async function GET(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const { searchParams } = new URL(request.url);
  const branchId = searchParams.get("branchId") || "";
  const canManage = canManagePaymentConfig(session);

  try {
    const canReadPos =
      canManage ||
      hasPermission(session.user?.permissions || [], "pos:write") ||
      hasPermission(session.user?.permissions || [], "reports:read");
    if (!canReadPos) {
      return apiError("FORBIDDEN", "You do not have permission to view payment configuration.", 403);
    }

    if (branchId) {
      const allowed = new Set((session.authorizedBranches || []).map((b) => b.id));
      if (!allowed.has(branchId)) {
        return apiError("FORBIDDEN", "You do not have access to this branch.", 403);
      }
      const effective = await resolveEffectiveBranchPaymentConfig(session.business.id, branchId, {
        includeSecrets: false,
      });
      return apiSuccess({ effective, canManage });
    }

    const data = await getBusinessPaymentConfig(session.business.id, { includeSecrets: false });
    return apiSuccess({ ...data, canManage });
  } catch (err) {
    console.error("GET /api/v1/business/payment-config failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to load payment configuration.", 503);
  }
}

export async function PUT(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }
  if (!canManagePaymentConfig(session)) {
    return apiError("FORBIDDEN", "Only Business Owners or Admins can modify payment configuration.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const result = await updateBusinessPaymentConfig(session, body);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess(result);
  } catch (err) {
    console.error("PUT /api/v1/business/payment-config failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to save payment configuration.", 503);
  }
}
