import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { getSuperAdminKhataOverview } from "@/lib/khata/service";

export async function GET() {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const data = await getSuperAdminKhataOverview();
    return apiSuccess(data);
  } catch (err) {
    console.error("GET /api/v1/admin/khata failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load Khata platform analytics.", 500);
  }
}
