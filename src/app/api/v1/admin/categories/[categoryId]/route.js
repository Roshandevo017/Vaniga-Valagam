import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import {
  deleteBusinessCategory,
  updateBusinessCategory,
} from "@/lib/admin/platformManagement";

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
    const { categoryId } = await context.params;
    const result = await updateBusinessCategory(session, categoryId, body);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess({ categories: result.categories, counts: result.counts });
  } catch (err) {
    console.error("PATCH /api/v1/admin/categories/[categoryId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update business category.", 500);
  }
}

export async function DELETE(_request, context) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const { categoryId } = await context.params;
    const result = await deleteBusinessCategory(session, categoryId);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess({ categories: result.categories, counts: result.counts });
  } catch (err) {
    console.error("DELETE /api/v1/admin/categories/[categoryId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to delete business category.", 500);
  }
}
