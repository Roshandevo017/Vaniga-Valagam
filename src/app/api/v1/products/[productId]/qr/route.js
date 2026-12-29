import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { isValidUuid } from "@/lib/branch/service";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { canAccessProductForSession, getProductById } from "@/lib/product/service";
import {
  createOrReplaceProductQr,
  deactivateProductQr,
  getActiveQrForProduct,
  getQrPermissionsForSession,
  updateProductQrSettings,
} from "@/lib/product/qrService";

const Q_GET_BUSINESS_BASIC = `
  query GetBusinessBasicForQr($id: UUID!) {
    business(id: $id) {
      id
      name
      logoUrl
      phone
      email
      addressLine1
      city
      state
      postalCode
      currency
    }
  }
`;

export async function GET(_request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getQrPermissionsForSession(session);
  if (!perms.canRead) {
    return apiError("FORBIDDEN", "You do not have permission to view product QR codes.", 403);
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

    const [qr, bizData] = await Promise.all([
      getActiveQrForProduct(product.id, session.business.id),
      executeAdminGraphql(Q_GET_BUSINESS_BASIC, { id: session.business.id }),
    ]);

    const biz = bizData?.business || session.business;
    return apiSuccess({
      qr,
      business: {
        name: biz?.name || session.business?.name || "",
        logoUrl: biz?.logoUrl || null,
        phone: biz?.phone || null,
        email: biz?.email || null,
        addressLine1: biz?.addressLine1 || null,
        city: biz?.city || null,
        state: biz?.state || null,
        postalCode: biz?.postalCode || null,
        currency: biz?.currency || "INR",
      },
      permissions: perms,
    });
  } catch (err) {
    console.error("GET /api/v1/products/[productId]/qr failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to load product QR.", 503);
  }
}

export async function POST(request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getQrPermissionsForSession(session);
  if (!perms.canManage) {
    return apiError("FORBIDDEN", "You do not have permission to generate or assign product QR codes.", 403);
  }

  const { productId } = await context.params;
  if (!isValidUuid(productId)) {
    return apiError("VALIDATION_ERROR", "Invalid product ID format.", 422);
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  try {
    const product = await getProductById(productId);
    if (!product) {
      return apiError("NOT_FOUND", "Product not found.", 404);
    }
    if (!canAccessProductForSession(session, product)) {
      return apiError("FORBIDDEN", "You do not have access to this product.", 403);
    }

    const customQrRef =
      typeof body.qrRef === "string" && body.qrRef.trim() ? body.qrRef.trim() : null;
    const source = customQrRef
      ? String(body.source || "MANUAL_ASSIGN").toUpperCase()
      : "MANUAL_GENERATE";
    const allowedSources = new Set(["MANUAL_GENERATE", "MANUAL_ASSIGN", "MANUAL_UPLOAD"]);

    const result = await createOrReplaceProductQr({
      businessId: session.business.id,
      businessName: session.business.name || null,
      productId: product.id,
      actorUserId: session.user?.id || null,
      customQrRef,
      source: allowedSources.has(source) ? source : "MANUAL_GENERATE",
      allowReplace: Boolean(body.replace),
      labelSettings: body.labelSettings || null,
    });

    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }

    return apiSuccess({
      qr: result.qr,
      replaced: Boolean(result.replaced),
      alreadyExists: Boolean(result.alreadyExists),
    }, result.replaced ? 200 : 201);
  } catch (err) {
    console.error("POST /api/v1/products/[productId]/qr failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to assign product QR code.", 503);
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

  const perms = getQrPermissionsForSession(session);
  if (!perms.canManage) {
    return apiError("FORBIDDEN", "You do not have permission to update QR settings.", 403);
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
    const product = await getProductById(productId);
    if (!product) {
      return apiError("NOT_FOUND", "Product not found.", 404);
    }
    if (!canAccessProductForSession(session, product)) {
      return apiError("FORBIDDEN", "You do not have access to this product.", 403);
    }

    const result = await updateProductQrSettings({
      businessId: session.business.id,
      businessName: session.business.name || null,
      productId: product.id,
      actorUserId: session.user?.id || null,
      labelSettings: body.labelSettings || body,
    });

    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess({ qr: result.qr });
  } catch (err) {
    console.error("PATCH /api/v1/products/[productId]/qr failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to update QR settings.", 503);
  }
}

export async function DELETE(request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getQrPermissionsForSession(session);
  if (!perms.canManage) {
    return apiError("FORBIDDEN", "You do not have permission to deactivate QR codes.", 403);
  }

  const { productId } = await context.params;
  if (!isValidUuid(productId)) {
    return apiError("VALIDATION_ERROR", "Invalid product ID format.", 422);
  }

  let reason = "Deactivated by authorized user";
  try {
    const body = await request.json();
    if (body?.reason) reason = String(body.reason);
  } catch {
    // Optional body
  }

  try {
    const product = await getProductById(productId);
    if (!product) {
      return apiError("NOT_FOUND", "Product not found.", 404);
    }
    if (!canAccessProductForSession(session, product)) {
      return apiError("FORBIDDEN", "You do not have access to this product.", 403);
    }

    const result = await deactivateProductQr({
      businessId: session.business.id,
      businessName: session.business.name || null,
      productId: product.id,
      actorUserId: session.user?.id || null,
      reason,
    });

    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess({ qr: result.qr });
  } catch (err) {
    console.error("DELETE /api/v1/products/[productId]/qr failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to deactivate QR code.", 503);
  }
}
