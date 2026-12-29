import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import {
  formatVerificationsCsv,
  listBusinessVerifications,
} from "@/lib/admin/platformManagement";

export async function GET(request) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const { searchParams } = new URL(request.url);
    const isCsvExport = String(searchParams.get("export") || "").toLowerCase() === "csv";
    const result = await listBusinessVerifications({
      search: searchParams.get("q") || "",
      status: searchParams.get("status") || "ALL",
      city: searchParams.get("city") || "ALL",
      businessType: searchParams.get("businessType") || "ALL",
      planCode: searchParams.get("planCode") || "ALL",
      fromDate: searchParams.get("fromDate") || "",
      toDate: searchParams.get("toDate") || "",
      page: Number(searchParams.get("page") || 1),
      pageSize: Number(searchParams.get("pageSize") || 20),
      exportAll: isCsvExport,
    });

    if (isCsvExport) {
      const csv = formatVerificationsCsv(result.items || []);
      return new Response(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="business-applications.csv"',
          "Cache-Control": "no-store",
        },
      });
    }

    return apiSuccess(result);
  } catch (err) {
    console.error("GET /api/v1/admin/verifications failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load business verifications.", 500);
  }
}
