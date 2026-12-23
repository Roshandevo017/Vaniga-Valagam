import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  archivePlatformPlan,
  assertSuperAdminSession,
  deleteOrArchivePlatformPlan,
  updatePlatformPlan,
} from "@/lib/admin/service";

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
    const { planId } = await context.params;
    const action = String(body?.action || "").trim().toUpperCase();
    const result =
      action === "ARCHIVE" || action === "ACTIVATE"
        ? await archivePlatformPlan(session, planId, { isActive: action === "ACTIVATE" })
        : await updatePlatformPlan(session, planId, body);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess({ archived: result.archived, plans: result.plans });
  } catch (err) {
    console.error("PATCH /api/v1/admin/plans/[planId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update plan.", 500);
  }
}

export async function DELETE(_request, context) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const { planId } = await context.params;
    const result = await deleteOrArchivePlatformPlan(session, planId);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess({ deleted: Boolean(result.deleted), archived: Boolean(result.archived), plans: result.plans });
  } catch (err) {
    console.error("DELETE /api/v1/admin/plans/[planId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to delete or archive plan.", 500);
  }
}
