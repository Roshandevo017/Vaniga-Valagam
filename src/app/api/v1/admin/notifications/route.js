import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { listGovernanceNotifications } from "@/lib/admin/governanceNotifications";

export async function GET(request) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const { searchParams } = new URL(request.url);
    const result = await listGovernanceNotifications({
      search: searchParams.get("q") || "",
      businessId: searchParams.get("businessId") || "ALL",
      ownerId: searchParams.get("ownerId") || "ALL",
      eventType: searchParams.get("eventType") || "ALL",
      channel: searchParams.get("channel") || "ALL",
      status: searchParams.get("status") || "ALL",
      fromDate: searchParams.get("fromDate") || "",
      toDate: searchParams.get("toDate") || "",
      page: Number(searchParams.get("page") || 1),
      pageSize: Number(searchParams.get("pageSize") || 20),
    });
    return apiSuccess(result);
  } catch (err) {
    console.error("GET /api/v1/admin/notifications failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load governance notifications.", 500);
  }
}
