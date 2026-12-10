import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession, updatePlatformUser } from "@/lib/admin/service";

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
    const { userId } = await context.params;
    const result = await updatePlatformUser(session, userId, body);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess({ updated: true });
  } catch (err) {
    console.error("PATCH /api/v1/admin/users/[userId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update user.", 500);
  }
}

export async function DELETE(request, context) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  let body = {};
  try {
    body = await request.json();
  } catch {
    // optional reason
  }

  try {
    const { userId } = await context.params;
    const result = await updatePlatformUser(session, userId, {
      isActive: false,
      reason: body?.reason || "Deactivated/archived by Super Admin",
    });
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess({ deactivated: true });
  } catch (err) {
    console.error("DELETE /api/v1/admin/users/[userId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to deactivate user.", 500);
  }
}
