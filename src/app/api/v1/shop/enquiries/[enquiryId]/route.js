import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  convertEnquiryToCustomer,
  getShopPermissionsForSession,
  updateStorefrontEnquiry,
} from "@/lib/shop/service";

export async function PATCH(request, context) {
  try {
    const session = await getServerSession();
    if (!session?.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
    if (!session.business?.id) return apiError("NO_BUSINESS", "Business context required.", 403);

    const perms = getShopPermissionsForSession(session);
    if (!perms.canManageOrders && !perms.canManageSettings) {
      return apiError("FORBIDDEN", "Insufficient permissions to update enquiries.", 403);
    }

    const { enquiryId } = await context.params;
    const body = await request.json();
    const enquiry = await updateStorefrontEnquiry(session, enquiryId, body);
    return apiSuccess({ enquiry });
  } catch (err) {
    return apiError(err?.code || "INTERNAL_ERROR", err?.message || "Failed to update enquiry.", err?.status || 500);
  }
}

export async function POST(_request, context) {
  try {
    const session = await getServerSession();
    if (!session?.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
    if (!session.business?.id) return apiError("NO_BUSINESS", "Business context required.", 403);

    const perms = getShopPermissionsForSession(session);
    if (!perms.canManageOrders && !perms.canManageSettings) {
      return apiError("FORBIDDEN", "Insufficient permissions to convert enquiry.", 403);
    }

    const { enquiryId } = await context.params;
    const result = await convertEnquiryToCustomer(session, enquiryId);
    return apiSuccess(result);
  } catch (err) {
    return apiError(err?.code || "INTERNAL_ERROR", err?.message || "Failed to convert enquiry.", err?.status || 500);
  }
}
