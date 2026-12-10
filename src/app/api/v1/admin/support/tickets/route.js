import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { listAdminSupportTickets } from "@/lib/admin/support";

export async function GET(request) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const { searchParams } = new URL(request.url);
    const result = await listAdminSupportTickets({
      search: searchParams.get("q") || "",
      status: searchParams.get("status") || "ALL",
      category: searchParams.get("category") || "ALL",
      priority: searchParams.get("priority") || "ALL",
      fromDate: searchParams.get("fromDate") || "",
      toDate: searchParams.get("toDate") || "",
      sort: searchParams.get("sort") || "updated_desc",
      page: Number(searchParams.get("page") || 1),
      pageSize: Number(searchParams.get("pageSize") || 15),
    });
    return apiSuccess(result);
  } catch (err) {
    console.error("GET /api/v1/admin/support/tickets failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load support tickets.", 500);
  }
}
