import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  createStorefrontEnquiry,
  getShopPermissionsForSession,
  getStorefrontEnquiriesOverview,
} from "@/lib/shop/service";

export async function GET() {
  try {
    const session = await getServerSession();
    if (!session) return apiError("Authentication required.", 401, "UNAUTHORIZED");
    if (!session.business?.id) return apiError("Business context required.", 403, "NO_BUSINESS");

    const perms = getShopPermissionsForSession(session);
    if (!perms.canRead) return apiError("Insufficient permissions.", 403, "FORBIDDEN");

    const data = await getStorefrontEnquiriesOverview(session);
    return apiSuccess(data);
  } catch (err) {
    return apiError(err?.message || "Failed to load enquiries.", err?.status || 500, err?.code || "INTERNAL_ERROR");
  }
}

export async function POST(request) {
  try {
    const session = await getServerSession();
    if (!session) return apiError("Authentication required.", 401, "UNAUTHORIZED");
    if (!session.business?.id) return apiError("Business context required.", 403, "NO_BUSINESS");

    const perms = getShopPermissionsForSession(session);
    if (!perms.canManageOrders && !perms.canManageSettings) {
      return apiError("Insufficient permissions to create enquiries.", 403, "FORBIDDEN");
    }

    const body = await request.json();
    const enquiry = await createStorefrontEnquiry(session.business.id, body, session.user?.id || null);
    return apiSuccess({ enquiry }, 201);
  } catch (err) {
    return apiError(err?.message || "Failed to create enquiry.", err?.status || 500, err?.code || "INTERNAL_ERROR", err?.fieldErrors);
  }
}
