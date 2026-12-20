import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import {
  getBusinessVerificationDetail,
  reviewBusinessVerification,
} from "@/lib/admin/platformManagement";

export async function GET(_request, context) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const { businessId } = await context.params;
    const detail = await getBusinessVerificationDetail(businessId);
    if (!detail) return apiError("NOT_FOUND", "Business not found.", 404);
    return apiSuccess(detail);
  } catch (err) {
    console.error("GET /api/v1/admin/verifications/[businessId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load verification details.", 500);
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
    const result = await reviewBusinessVerification(session, businessId, body);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess(result.detail);
  } catch (err) {
    console.error("PATCH /api/v1/admin/verifications/[businessId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update verification status.", 500);
  }
}
