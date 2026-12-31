import { hasPermission, USER_ROLES } from "@/lib/auth/rbac";
import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { disconnectBusinessMerchant } from "@/lib/payments/merchant/configStore";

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

export async function DELETE() {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "Active business context required.", 403);
  }
  if (!canManagePaymentConfig(session)) {
    return apiError("FORBIDDEN", "Only Business Owners or Admins can disconnect merchant accounts.", 403);
  }

  try {
    const result = await disconnectBusinessMerchant(session);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess(result);
  } catch (err) {
    console.error("DELETE /api/v1/business/payment-config/disconnect failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to disconnect merchant account.", 503);
  }
}
