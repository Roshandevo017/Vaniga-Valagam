import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import {
  formatAuditLogsCsv,
  listEnhancedAuditLogs,
} from "@/lib/admin/monitoringService";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const GET = withApiTelemetry("SECURITY", "/api/v1/admin/audit-logs", async (request) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  try {
    const { searchParams } = new URL(request.url);
    const isCsvExport = String(searchParams.get("export") || "").toLowerCase() === "csv";
    const data = await listEnhancedAuditLogs({
      search: searchParams.get("q") || "",
      businessId: searchParams.get("businessId") || "",
      targetId: searchParams.get("targetId") || "",
      businessName: searchParams.get("businessName") || "",
      actorUserId: searchParams.get("actorUserId") || "",
      action: searchParams.get("action") || "ALL",
      targetType: searchParams.get("targetType") || "ALL",
      result: searchParams.get("result") || "ALL",
      fromDate: searchParams.get("fromDate") || "",
      toDate: searchParams.get("toDate") || "",
      page: Number(searchParams.get("page") || 1),
      pageSize: Number(searchParams.get("pageSize") || 25),
      exportAll: isCsvExport,
    });

    if (isCsvExport) {
      const csv = formatAuditLogsCsv(data.logs || []);
      return new Response(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="governance-audit-logs.csv"',
          "Cache-Control": "no-store",
        },
      });
    }

    return apiSuccess(data);
  } catch (err) {
    console.error("GET /api/v1/admin/audit-logs failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load audit logs.", 500);
  }
});
