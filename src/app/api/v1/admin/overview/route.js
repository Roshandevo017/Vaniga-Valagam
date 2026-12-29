import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession, getPlatformOverview } from "@/lib/admin/service";

export async function GET(request) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) {
    return apiError(guard.code, guard.message, guard.status);
  }

  try {
    const { searchParams } = new URL(request.url);
    const fromDate = searchParams.get("fromDate") || "";
    const toDate = searchParams.get("toDate") || "";
    const overview = await getPlatformOverview({ fromDate, toDate });
    return apiSuccess(overview);
  } catch (err) {
    console.error("GET /api/v1/admin/overview failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load platform overview.", 500);
  }
}
