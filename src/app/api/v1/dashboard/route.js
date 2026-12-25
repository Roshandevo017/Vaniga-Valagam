import { validDateRange } from "@/lib/reports/validation";
import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { getMainDashboardData } from "@/lib/dashboard/service";

export async function GET(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    if (!validDateRange(searchParams.get("fromDate"), searchParams.get("toDate"))) {
      return apiError("VALIDATION_ERROR", "Choose a valid date range.", 422);
    }
    const result = await getMainDashboardData(session, {
      fromDate: searchParams.get("fromDate") || "",
      toDate: searchParams.get("toDate") || "",
      branchId: searchParams.get("branchId") || "all",
      categoryId: searchParams.get("categoryId") || "all",
    });
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess(result.data);
  } catch (err) {
    console.error("GET /api/v1/dashboard failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load dashboard analytics.", 500);
  }
}
