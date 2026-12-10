import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  calculatePosQuote,
  getPosPermissionsForSession,
  validateSaleCreatePayload,
} from "@/lib/pos/service";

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
    return apiError("FORBIDDEN", "You do not have permission to access POS.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const validation = validateSaleCreatePayload({
    ...body,
    status: "PENDING",
  });
  if (!validation.valid) {
    return apiError("VALIDATION_ERROR", validation.message, 422);
  }

  if (!perms.isBusinessWide) {
    const allowed = new Set((session.authorizedBranches || []).map((b) => b.id));
    if (!allowed.has(validation.data.branchId)) {
      return apiError(
        "FORBIDDEN",
        "You can only quote sales for your authorized branch.",
        403
      );
    }
  }

  try {
    const result = await calculatePosQuote(session, validation.data);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess({ quote: result.quote });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to calculate verified quote.", 503);
  }
}
