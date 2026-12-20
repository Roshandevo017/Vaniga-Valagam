import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { generateFinancialReport } from "@/lib/admin/financialService";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const GET = withApiTelemetry("FINANCE", "/api/v1/admin/financial-reports", async (request) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  try {
    const { searchParams } = new URL(request.url);
    const data = await generateFinancialReport({
      reportType: searchParams.get("reportType") || "REVENUE",
      fromDate: searchParams.get("fromDate") || "",
      toDate: searchParams.get("toDate") || "",
    });
    return apiSuccess(data);
  } catch (err) {
    console.error("GET /api/v1/admin/financial-reports failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to generate financial report.", 500);
  }
});
