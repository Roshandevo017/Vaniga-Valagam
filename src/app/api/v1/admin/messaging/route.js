import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { updateGlobalMessagingConfig } from "@/lib/messaging/configStore";
import { getSuperAdminMessagingOverview } from "@/lib/messaging/engine";

export async function GET() {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const data = await getSuperAdminMessagingOverview();
    return apiSuccess(data);
  } catch (err) {
    console.error("GET /api/v1/admin/messaging failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load platform messaging overview.", 500);
  }
}

export async function PATCH(request) {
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
    const res = await updateGlobalMessagingConfig(session, body);
    if (!res.ok) return apiError(res.code || "VALIDATION_ERROR", res.message, res.status || 422);
    return apiSuccess(res);
  } catch (err) {
    console.error("PATCH /api/v1/admin/messaging failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to save global messaging configuration.", 500);
  }
}
