import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { getShopPermissionsForSession, getStorefrontDashboardData } from "@/lib/shop/service";

export async function GET(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getShopPermissionsForSession(session);
  if (!perms.canViewReports) {
    return apiError("FORBIDDEN", "You do not have permission to view the Storefront Dashboard.", 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const result = await getStorefrontDashboardData(session, {
      fromDate: searchParams.get("fromDate") || "",
      toDate: searchParams.get("toDate") || "",
      branchId: searchParams.get("branchId") || "",
    });
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess({ ...result.data, permissions: perms });
  } catch (err) {
    console.error("GET /api/v1/shop/dashboard failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load Storefront Dashboard.", 500);
  }
}
