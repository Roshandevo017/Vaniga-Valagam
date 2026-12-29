import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { getOwnerBusinessPortfolio } from "@/lib/admin/ownerPortfolio";

export async function GET(request, context) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const { userId } = await context.params;
    const { searchParams } = new URL(request.url);
    const result = await getOwnerBusinessPortfolio(userId, {
      search: searchParams.get("q") || "",
      status: searchParams.get("status") || "ALL",
      page: Number(searchParams.get("page") || 1),
      pageSize: Number(searchParams.get("pageSize") || 20),
    });

    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess(result.portfolio);
  } catch (err) {
    console.error("GET /api/v1/admin/users/[userId]/businesses failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load owner business portfolio.", 500);
  }
}
