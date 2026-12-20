import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { getPlatformOnboardingReport } from "@/lib/admin/platformManagement";

export async function GET(request) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const { searchParams } = new URL(request.url);
    const result = await getPlatformOnboardingReport({
      search: searchParams.get("q") || "",
      status: searchParams.get("status") || "ALL",
    });
    return apiSuccess(result);
  } catch (err) {
    console.error("GET /api/v1/admin/onboarding failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load onboarding report.", 500);
  }
}
