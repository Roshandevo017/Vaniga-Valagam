import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/rbac";
import { updateCustomerMessagingConsent } from "@/lib/messaging/configStore";

export async function PATCH(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "Active business context required.", 403);
  }
  if (!hasPermission(session.user?.permissions || [], "crm:write")) {
    return apiError("FORBIDDEN", "Customer write permission required.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const res = await updateCustomerMessagingConsent({
      businessId: session.business.id,
      customerId: body?.customerId,
      consentPatch: body || {},
    });
    if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
    return apiSuccess(res);
  } catch (err) {
    console.error("PATCH /api/v1/notifications/messaging/consent failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update customer messaging consent.", 500);
  }
}
