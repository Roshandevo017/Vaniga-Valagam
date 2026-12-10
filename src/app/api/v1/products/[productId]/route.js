import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { isValidUuid } from "@/lib/branch/service";
import {
  canAccessProductForSession,
  findDuplicateProduct,
  getProductById,
  getProductPermissionsForSession,
  updateProductById,
  validateProductRelations,
  validateProductUpdatePayload,
} from "@/lib/product/service";

export async function GET(_request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getProductPermissionsForSession(session);
  if (!perms.canRead) {
    return apiError("FORBIDDEN", "You do not have permission to view product details.", 403);
  }

  const { productId } = await context.params;
  if (!isValidUuid(productId)) {
    return apiError("VALIDATION_ERROR", "Invalid product ID format.", 422);
  }

  try {
    const product = await getProductById(productId);
    if (!product) {
      return apiError("NOT_FOUND", "Product not found.", 404);
    }
    if (!canAccessProductForSession(session, product)) {
      return apiError("FORBIDDEN", "You do not have access to this product.", 403);
    }

    return apiSuccess({ product, permissions: perms });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to load product details.", 503);
  }
}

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
    return apiError("FORBIDDEN", "You do not have permission to update products.", 403);
  }

  const { productId } = await context.params;
  if (!isValidUuid(productId)) {
    return apiError("VALIDATION_ERROR", "Invalid product ID format.", 422);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const existing = await getProductById(productId);
    if (!existing) {
      return apiError("NOT_FOUND", "Product not found.", 404);
    }
    if (!canAccessProductForSession(session, existing)) {
      return apiError("FORBIDDEN", "You do not have access to modify this product.", 403);
    }

    const validation = validateProductUpdatePayload(body, existing);
    if (!validation.valid) {
      return apiError("VALIDATION_ERROR", validation.message, 422);
    }

    if (!perms.isBusinessWide && validation.data.branchId) {
      const allowed = new Set((session.authorizedBranches || []).map((b) => b.id));
      if (!allowed.has(validation.data.branchId)) {
        return apiError(
          "FORBIDDEN",
          "You can only assign products to your authorized branch.",
          403
        );
      }
    }

    const relCheck = await validateProductRelations(
      session.business.id,
      validation.data.categoryId,
      validation.data.branchId
    );
    if (!relCheck.ok) {
      return apiError("FORBIDDEN", relCheck.message, relCheck.status);
    }

    const dup = await findDuplicateProduct(
      session.business.id,
      validation.data.sku,
      validation.data.barcode,
      existing.id
    );
    if (dup.duplicate) {
      return apiError("CONFLICT", dup.message, 409);
    }

    const updated = await updateProductById(existing.id, validation.data);
    return apiSuccess({ product: updated, permissions: perms });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to update product.", 503);
  }
}
