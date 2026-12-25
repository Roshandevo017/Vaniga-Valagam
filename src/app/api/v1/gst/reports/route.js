import { hasPermission } from "@/lib/auth/rbac";
import { apiError, apiSuccess, getServerSession, resolveEffectiveBranchScope } from "@/lib/auth/session";
import { validDateRange } from "@/lib/reports/validation";
import { generateGstComplianceReports } from "@/lib/gst/gst-compliance-service";

export async function GET(request) {
  const session = await getServerSession();
  if (!session?.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }
  if (!hasPermission(session.user?.permissions || [], "reports:read")) {
    return apiError("FORBIDDEN", "You do not have permission to view GST reports.", 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const fromDate = searchParams.get("fromDate") || "";
    const toDate = searchParams.get("toDate") || "";
    if (!validDateRange(fromDate, toDate)) {
      return apiError("VALIDATION_ERROR", "Choose a valid date range.", 422);
    }
    const scope = resolveEffectiveBranchScope(session, searchParams.get("branchId"));
    if (!scope.ok) {
      return apiError(scope.code, scope.message, scope.status);
    }
    const report = await generateGstComplianceReports(session.business.id, {
      branchId: scope.branchScope === "ALL" ? "all" : scope.branchId || "__none__",
      gstin: searchParams.get("gstin") || "ALL",
      fromDate: searchParams.get("fromDate") || "",
      toDate: searchParams.get("toDate") || "",
    });
    return apiSuccess({
      report,
      canManage: hasPermission(session.user?.permissions || [], "business:write"),
    });
  } catch (err) {
    console.error("GET /api/v1/gst/reports failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to load GST compliance reports.", 503);
  }
}
