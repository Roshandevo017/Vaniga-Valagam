import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  archivePlatformBusiness,
  assertSuperAdminSession,
  getPlatformBusinessDetail,
  updatePlatformBusiness,
} from "@/lib/admin/service";

export async function GET(_request, context) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const { businessId } = await context.params;
    const detail = await getPlatformBusinessDetail(businessId);
    if (!detail) return apiError("NOT_FOUND", "Business not found.", 404);
    return apiSuccess(detail);
  } catch (err) {
    console.error("GET /api/v1/admin/businesses/[businessId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load business details.", 500);
  }
}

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
    const result = await updatePlatformBusiness(session, businessId, body);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess(result.detail);
  } catch (err) {
    console.error("PATCH /api/v1/admin/businesses/[businessId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update business.", 500);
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
    const { businessId } = await context.params;
    const result = await archivePlatformBusiness(session, businessId, body?.reason || null);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess({ archived: true, detail: result.detail });
  } catch (err) {
    console.error("DELETE /api/v1/admin/businesses/[businessId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to archive business.", 500);
  }
}
