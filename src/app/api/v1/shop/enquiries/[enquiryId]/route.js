import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  convertEnquiryToCustomer,
  getShopPermissionsForSession,
  updateStorefrontEnquiry,
} from "@/lib/shop/service";

export async function PATCH(request, context) {
  try {
    const session = await getServerSession();
    if (!session) return apiError("Authentication required.", 401, "UNAUTHORIZED");
    if (!session.business?.id) return apiError("Business context required.", 403, "NO_BUSINESS");

    const perms = getShopPermissionsForSession(session);
    if (!perms.canManageOrders && !perms.canManageSettings) {
      return apiError("Insufficient permissions to update enquiries.", 403, "FORBIDDEN");
    }

    const { enquiryId } = await context.params;
    const body = await request.json();
    const enquiry = await updateStorefrontEnquiry(session, enquiryId, body);
    return apiSuccess({ enquiry });
  } catch (err) {
    return apiError(err?.message || "Failed to update enquiry.", err?.status || 500, err?.code || "INTERNAL_ERROR");
  }
}

export async function POST(_request, context) {
  try {
    const session = await getServerSession();
    if (!session) return apiError("Authentication required.", 401, "UNAUTHORIZED");
    if (!session.business?.id) return apiError("Business context required.", 403, "NO_BUSINESS");

    const perms = getShopPermissionsForSession(session);
    if (!perms.canManageOrders && !perms.canManageSettings) {
      return apiError("Insufficient permissions to convert enquiry.", 403, "FORBIDDEN");
    }

    const { enquiryId } = await context.params;
    const result = await convertEnquiryToCustomer(session, enquiryId);
    return apiSuccess(result);
  } catch (err) {
    return apiError(err?.message || "Failed to convert enquiry.", err?.status || 500, err?.code || "INTERNAL_ERROR");
  }
}
