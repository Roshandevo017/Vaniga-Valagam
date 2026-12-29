import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  createProductForBusiness,
  findDuplicateProduct,
  getProductPermissionsForSession,
  listProductsForBusiness,
  validateProductCreatePayload,
  validateProductRelations,
} from "@/lib/product/service";
import { createOrReplaceProductQr } from "@/lib/product/qrService";

export async function GET(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getProductPermissionsForSession(session);
  if (!perms.canRead) {
    return apiError("FORBIDDEN", "You do not have permission to view products.", 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const result = await listProductsForBusiness(session.business.id, {
      search: searchParams.get("q") || "",
      categoryId: searchParams.get("categoryId") || "all",
      branchId: searchParams.get("branchId") || "all",
      productType: searchParams.get("productType") || "ALL",
      status: searchParams.get("status") || "all",
      page: searchParams.get("page") || 1,
      pageSize: searchParams.get("pageSize") || 10,
      restrictToAuthorized: !perms.isBusinessWide,
      authorizedBranchIds: (session.authorizedBranches || []).map((b) => b.id),
    });

    return apiSuccess({
      products: result.products,
      pagination: result.pagination,
      summary: result.summary,
      categories: result.categories,
      branches: result.branches,
      permissions: perms,
    });
  } catch (err) {
    console.error("GET /api/v1/products failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to load products.", 503);
  }
}

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getProductPermissionsForSession(session);
  if (!perms.canWrite) {
    return apiError("FORBIDDEN", "You do not have permission to create products.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const validation = validateProductCreatePayload(body);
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

  try {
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
      validation.data.barcode
    );
    if (dup.duplicate) {
      return apiError("CONFLICT", dup.message, 409);
    }

    const created = await createProductForBusiness(session.business.id, validation.data);
    if (!created) {
      return apiError("DATA_CONNECT_ERROR", "Unable to create product.", 503);
    }

    // Automatically generate a unique, stable QR code only AFTER the product is saved.
    let qr = null;
    try {
      const qrResult = await createOrReplaceProductQr({
        businessId: session.business.id,
        businessName: session.business.name || null,
        productId: created.id,
        actorUserId: session.user?.id || null,
        source: "AUTO",
        allowReplace: false,
      });
      if (qrResult.ok) qr = qrResult.qr;
    } catch (qrErr) {
      console.error("Auto QR generation failed after product creation:", qrErr?.message || qrErr);
    }

    return apiSuccess({ product: created, qr, permissions: perms }, 201);
  } catch (err) {
    console.error("POST /api/v1/products failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to create product.", 503);
  }
}
