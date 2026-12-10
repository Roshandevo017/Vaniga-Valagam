import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession, listPlatformActivity } from "@/lib/admin/service";

export async function GET(request) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const { searchParams } = new URL(request.url);
    const result = await listPlatformActivity({
      search: searchParams.get("q") || "",
      action: searchParams.get("action") || "ALL",
      businessName: searchParams.get("businessName") || "ALL",
      fromDate: searchParams.get("fromDate") || "",
      toDate: searchParams.get("toDate") || "",
      page: Number(searchParams.get("page") || 1),
      pageSize: Number(searchParams.get("pageSize") || 25),
    });
    return apiSuccess(result);
  } catch (err) {
    console.error("GET /api/v1/admin/activity failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load audit logs.", 500);
  }
}
