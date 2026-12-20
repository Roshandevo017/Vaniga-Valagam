import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { listPlatformBranches } from "@/lib/admin/platformManagement";

export async function GET(request) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const { searchParams } = new URL(request.url);
    const result = await listPlatformBranches({
      search: searchParams.get("q") || "",
      businessId: searchParams.get("businessId") || "ALL",
      status: searchParams.get("status") || "ALL",
      location: searchParams.get("location") || "ALL",
      page: Number(searchParams.get("page") || 1),
      pageSize: Number(searchParams.get("pageSize") || 20),
    });
    return apiSuccess(result);
  } catch (err) {
    console.error("GET /api/v1/admin/branches failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load branches.", 500);
  }
}
