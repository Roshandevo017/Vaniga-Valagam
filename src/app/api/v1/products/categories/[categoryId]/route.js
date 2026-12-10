import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { isValidUuid } from "@/lib/branch/service";
import {
  findCategoryByName,
  getCategoryById,
  getProductPermissionsForSession,
  updateCategoryById,
  validateCategoryPayload,
} from "@/lib/product/service";

export async function PATCH(request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getProductPermissionsForSession(session);
  if (!perms.canWrite) {
    return apiError("FORBIDDEN", "You do not have permission to update categories.", 403);
  }

  const { categoryId } = await context.params;
  if (!isValidUuid(categoryId)) {
    return apiError("VALIDATION_ERROR", "Invalid category ID format.", 422);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const existing = await getCategoryById(categoryId);
    if (!existing) {
      return apiError("NOT_FOUND", "Category not found.", 404);
    }
    if (existing.businessId !== session.business.id) {
      return apiError("FORBIDDEN", "You do not have access to this category.", 403);
    }

    const validation = validateCategoryPayload(body, existing);
    if (!validation.valid) {
      return apiError("VALIDATION_ERROR", validation.message, 422);
    }

    if (validation.data.name !== existing.name) {
      const dup = await findCategoryByName(session.business.id, validation.data.name);
      if (dup && dup.id !== existing.id) {
        return apiError(
          "CONFLICT",
          `Category "${validation.data.name}" already exists.`,
          409
        );
      }
    }

    const updated = await updateCategoryById(existing.id, validation.data);
    return apiSuccess({ category: updated, permissions: perms });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to update category.", 503);
  }
}
