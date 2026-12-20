import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { listBusinessVerifications } from "@/lib/admin/platformManagement";

export async function GET(request) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const { searchParams } = new URL(request.url);
    const result = await listBusinessVerifications({
      search: searchParams.get("q") || "",
      status: searchParams.get("status") || "ALL",
      page: Number(searchParams.get("page") || 1),
      pageSize: Number(searchParams.get("pageSize") || 20),
    });
    return apiSuccess(result);
  } catch (err) {
    console.error("GET /api/v1/admin/verifications failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load business verifications.", 500);
  }
}
