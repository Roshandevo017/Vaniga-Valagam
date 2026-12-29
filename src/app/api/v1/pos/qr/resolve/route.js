import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { getPosPermissionsForSession } from "@/lib/pos/service";
import { resolvePosProductByQrRef } from "@/lib/product/qrService";

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError(
      "FORBIDDEN",
      "No active business context associated with this account.",
      403
    );
  }

  const perms = getPosPermissionsForSession(session);
  if (!perms.canSell) {
    return apiError("FORBIDDEN", "You do not have permission to scan products in POS.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const qrRef = String(body?.qrRef || "").trim();
  const branchId = String(body?.branchId || "").trim();
  if (!qrRef) {
    return apiError("VALIDATION_ERROR", "QR reference is required.", 422);
  }

  try {
    const result = await resolvePosProductByQrRef(session, qrRef, branchId);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess({
      product: result.product,
      stock: result.stock,
      branch: result.branch,
      qrRef: result.qrRef,
    });
  } catch (err) {
    console.error("POST /api/v1/pos/qr/resolve failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to resolve scanned QR code.", 503);
  }
}
