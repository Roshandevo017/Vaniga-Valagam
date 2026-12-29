import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { getSuperAdminAccountingOverview } from "@/lib/accounting/service";

export async function GET() {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  try {
    return apiSuccess(await getSuperAdminAccountingOverview());
  } catch (err) {
    console.error("GET /api/v1/admin/accounting failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load accounting monitor.", 500);
  }
}
