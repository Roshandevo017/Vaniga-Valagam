import { hasPermission } from "@/lib/auth/rbac";
import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  deleteGstRegistrationById,
  getGstRegistrationById,
  UUID_REGEX,
  updateGstRegistrationById,
  validateGstRegistrationPayload,
} from "@/lib/business/gstService";

export async function PATCH(request, context) {
  try {
    const session = await getServerSession();
    if (!session?.authenticated) {
      return apiError("UNAUTHORIZED", "Authentication required.", 401);
    }
    if (!session.business?.id) {
      return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
    }
    if (!hasPermission(session.user?.permissions, "business:write")) {
      return apiError(
        "FORBIDDEN",
        "You do not have permission to update GST registrations.",
        403
      );
    }

    const { registrationId } = await context.params;
    if (!registrationId || !UUID_REGEX.test(registrationId)) {
      return apiError("BAD_REQUEST", "Invalid GST registration ID.", 400);
    }

    const existing = await getGstRegistrationById(registrationId);
    if (!existing || existing.businessId !== session.business.id) {
      return apiError("NOT_FOUND", "GST registration not found.", 404);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return apiError("BAD_REQUEST", "Invalid JSON request body.", 400);
    }

    const validation = validateGstRegistrationPayload(body, existing);
    if (!validation.valid) {
      return apiError("VALIDATION_ERROR", validation.message, 400);
    }

    const registration = await updateGstRegistrationById(
      session.business.id,
      registrationId,
      validation.data
    );
    return apiSuccess({ registration });
  } catch (err) {
    if (err?.status && err?.code) {
      return apiError(err.code, err.message, err.status);
    }
    console.error("PATCH /api/v1/businesses/gst-registrations/[id] error:", err);
    return apiError("INTERNAL_ERROR", "Failed to update GST registration.", 500);
  }
}

export async function DELETE(_request, context) {
  try {
    const session = await getServerSession();
    if (!session?.authenticated) {
      return apiError("UNAUTHORIZED", "Authentication required.", 401);
    }
    if (!session.business?.id) {
      return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
    }
    if (!hasPermission(session.user?.permissions, "business:write")) {
      return apiError(
        "FORBIDDEN",
        "You do not have permission to delete GST registrations.",
        403
      );
    }

    const { registrationId } = await context.params;
    if (!registrationId || !UUID_REGEX.test(registrationId)) {
      return apiError("BAD_REQUEST", "Invalid GST registration ID.", 400);
    }

    const existing = await getGstRegistrationById(registrationId);
    if (!existing || existing.businessId !== session.business.id) {
      return apiError("NOT_FOUND", "GST registration not found.", 404);
    }

    await deleteGstRegistrationById(session.business.id, registrationId);
    return apiSuccess({ deletedId: registrationId });
  } catch (err) {
    if (err?.status && err?.code) {
      return apiError(err.code, err.message, err.status);
    }
    console.error("DELETE /api/v1/businesses/gst-registrations/[id] error:", err);
    return apiError("INTERNAL_ERROR", "Failed to delete GST registration.", 500);
  }
}
