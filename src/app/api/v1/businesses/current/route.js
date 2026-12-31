import { hasPermission } from "@/lib/auth/rbac";
import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  getBusinessDetailsById,
  updateBusinessDetails,
  validateBusinessUpdatePayload,
} from "@/lib/business/service";

export async function GET() {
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

  if (!hasPermission(session.user.permissions, "business:read")) {
    return apiError(
      "FORBIDDEN",
      "You do not have permission to view business management details.",
      403
    );
  }

  try {
    const business = await getBusinessDetailsById(session.business.id);
    if (!business) {
      return apiError("NOT_FOUND", "Business profile not found.", 404);
    }
    return apiSuccess({
      business,
      canEdit: hasPermission(session.user.permissions, "business:write"),
    });
  } catch (err) {
    console.error("GET /api/v1/businesses/current failed:", err);
    return apiError(
      "DATA_CONNECT_ERROR",
      "Unable to load business profile.",
      503
    );
  }
}

export async function PATCH(request) {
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

  if (!hasPermission(session.user.permissions, "business:write")) {
    return apiError(
      "FORBIDDEN",
      "You do not have permission to update business settings.",
      403
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const validation = validateBusinessUpdatePayload(body);
  if (!validation.valid) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("PATCH /api/v1/businesses/current 422:", validation.message);
    }
    return apiError("VALIDATION_ERROR", validation.message, 422);
  }

  try {
    const updated = await updateBusinessDetails(
      session.business.id,
      validation.data
    );
    if (!updated) {
      return apiError("NOT_FOUND", "Business profile not found.", 404);
    }
    return apiSuccess({
      business: updated,
      canEdit: true,
    });
  } catch (err) {
    console.error("PATCH /api/v1/businesses/current failed:", err);
    return apiError(
      "DATA_CONNECT_ERROR",
      "Unable to save business profile changes.",
      503
    );
  }
}
