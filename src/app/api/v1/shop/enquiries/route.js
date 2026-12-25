import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  createStorefrontEnquiry,
  getShopPermissionsForSession,
  getStorefrontEnquiriesOverview,
} from "@/lib/shop/service";

export async function GET() {
  try {
    const session = await getServerSession();
    if (!session?.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
    if (!session.business?.id) return apiError("NO_BUSINESS", "Business context required.", 403);

    const perms = getShopPermissionsForSession(session);
    if (!perms.canRead) return apiError("FORBIDDEN", "Insufficient permissions.", 403);

    const data = await getStorefrontEnquiriesOverview(session);
    return apiSuccess(data);
  } catch (err) {
    return apiError(err?.code || "INTERNAL_ERROR", err?.message || "Failed to load enquiries.", err?.status || 500);
  }
}

export async function POST(request) {
  try {
    const session = await getServerSession();
    if (!session?.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
    if (!session.business?.id) return apiError("NO_BUSINESS", "Business context required.", 403);

    const perms = getShopPermissionsForSession(session);
    if (!perms.canManageOrders && !perms.canManageSettings) {
      return apiError("FORBIDDEN", "Insufficient permissions to create enquiries.", 403);
    }

    const body = await request.json();
    const enquiry = await createStorefrontEnquiry(session.business.id, body, session.user?.id || null);
    return apiSuccess({ enquiry }, 201);
  } catch (err) {
    return apiError(err?.code || "INTERNAL_ERROR", err?.message || "Failed to create enquiry.", err?.status || 500, err?.fieldErrors);
  }
}
