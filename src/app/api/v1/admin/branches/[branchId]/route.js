import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { updatePlatformBranchStatus } from "@/lib/admin/platformManagement";

export async function PATCH(request, context) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const { branchId } = await context.params;
    const result = await updatePlatformBranchStatus(session, branchId, body);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess({ isActive: result.isActive });
  } catch (err) {
    console.error("PATCH /api/v1/admin/branches/[branchId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update branch status.", 500);
  }
}
