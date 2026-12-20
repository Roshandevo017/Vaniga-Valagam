import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { listPaymentTransactions } from "@/lib/admin/financialService";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const GET = withApiTelemetry("FINANCE", "/api/v1/admin/transactions", async (request) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  try {
    const { searchParams } = new URL(request.url);
    const data = await listPaymentTransactions({
      search: searchParams.get("q") || "",
      status: searchParams.get("status") || "ALL",
      method: searchParams.get("method") || "ALL",
      fromDate: searchParams.get("fromDate") || "",
      toDate: searchParams.get("toDate") || "",
      page: Number(searchParams.get("page") || 1),
      pageSize: Number(searchParams.get("pageSize") || 20),
    });
    return apiSuccess(data);
  } catch (err) {
    console.error("GET /api/v1/admin/transactions failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load payment transactions.", 500);
  }
});
