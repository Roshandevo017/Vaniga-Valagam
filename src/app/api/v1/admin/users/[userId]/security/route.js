import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  assertSuperAdminSession,
  performUserSecurityAction,
} from "@/lib/admin/service";

export async function POST(request, context) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const action = String(body?.action || "").trim().toUpperCase();
  try {
    const { userId } = await context.params;
    const result = await performUserSecurityAction(session, userId, action);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess(result);
  } catch (err) {
    console.error("POST /api/v1/admin/users/[userId]/security failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to perform user security action.", 500);
  }
}
