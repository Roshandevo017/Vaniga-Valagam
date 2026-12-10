import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { listPlatformBillingAndInvoices } from "@/lib/admin/billing";

export async function GET(request) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const { searchParams } = new URL(request.url);
    const result = await listPlatformBillingAndInvoices({
      search: searchParams.get("q") || "",
      status: searchParams.get("status") || "ALL",
      method: searchParams.get("method") || "ALL",
      fromDate: searchParams.get("fromDate") || "",
      toDate: searchParams.get("toDate") || "",
      sort: searchParams.get("sort") || "date_desc",
      page: Number(searchParams.get("page") || 1),
      pageSize: Number(searchParams.get("pageSize") || 20),
    });
    return apiSuccess(result);
  } catch (err) {
    console.error("GET /api/v1/admin/billing failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load billing and transactions.", 500);
  }
}
