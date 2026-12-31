import { hasPermission, USER_ROLES } from "@/lib/auth/rbac";
import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { testBusinessMerchantConnection } from "@/lib/payments/merchant/configStore";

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

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context required.", 403);
  }
  if (!canManagePaymentConfig(session)) {
    return apiError("FORBIDDEN", "Only Business Owners or Admins can test merchant connections.", 403);
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  try {
    const result = await testBusinessMerchantConnection(session, {
      branchId: body?.branchId || null,
    });
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess(result);
  } catch (err) {
    console.error("POST /api/v1/business/payment-config/test failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to test merchant connection.", 503);
  }
}
