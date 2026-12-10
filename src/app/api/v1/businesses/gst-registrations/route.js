import { hasPermission } from "@/lib/auth/rbac";
import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  createGstRegistrationForBusiness,
  listGstRegistrationsForBusiness,
  validateGstRegistrationPayload,
} from "@/lib/business/gstService";

export async function GET() {
  try {
    const session = await getServerSession();
    if (!session?.authenticated) {
      return apiError("UNAUTHORIZED", "Authentication required.", 401);
    }
    if (!session.business?.id) {
      return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
    }
    if (!hasPermission(session.user?.permissions, "business:read")) {
      return apiError("FORBIDDEN", "You do not have permission to view GST registrations.", 403);
    }

    const registrations = await listGstRegistrationsForBusiness(session.business.id);
    return apiSuccess({ registrations });
  } catch (err) {
    console.error("GET /api/v1/businesses/gst-registrations error:", err);
    return apiError("INTERNAL_ERROR", "Failed to load GST registrations.", 500);
  }
}

export async function POST(request) {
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
        "You do not have permission to manage GST registrations.",
        403
      );
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return apiError("BAD_REQUEST", "Invalid JSON request body.", 400);
    }

    const validation = validateGstRegistrationPayload(body);
    if (!validation.valid) {
      return apiError("VALIDATION_ERROR", validation.message, 400);
    }

    const registration = await createGstRegistrationForBusiness(
      session.business.id,
      validation.data
    );
    return apiSuccess({ registration }, 201);
  } catch (err) {
    if (err?.status && err?.code) {
      return apiError(err.code, err.message, err.status);
    }
    console.error("POST /api/v1/businesses/gst-registrations error:", err);
    return apiError("INTERNAL_ERROR", "Failed to create GST registration.", 500);
  }
}
