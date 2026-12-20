import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  assertSuperAdminSession,
  updatePlatformBusiness,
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
    const { businessId } = await context.params;
    const status = String(body?.status || "").trim().toUpperCase();
    if (!["ACTIVE", "SUSPENDED"].includes(status)) {
      return apiError(
        "VALIDATION_ERROR",
        "Tenant status must be ACTIVE or SUSPENDED.",
        422
      );
    }

    const result = await updatePlatformBusiness(session, businessId, {
      status,
      reason: body?.reason || (status === "ACTIVE" ? "Reactivated by Super Admin" : ""),
    });
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess(result.detail);
  } catch (err) {
    console.error("PATCH /api/v1/admin/tenants/[businessId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update tenant status.", 500);
  }
}
