import { apiError, apiSuccess, getCustomerServerSession } from "@/lib/auth/session";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { cancelStoreReservation } from "@/lib/pickup/service";

export async function POST(request, { params }) {
  const { businessSlug, reservationId } = await params;
  const session = await getCustomerServerSession();
  if (!session?.authenticated || !session.user?.id) {
    return apiError("UNAUTHORIZED", "Please sign in to cancel your reservation.", 401);
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  try {
    const shopRes = await executeAdminGraphql(
      `query GetShopForCancel($slug: String!) {
        onlineShops(where: { slug: { eq: $slug } }, limit: 1) { businessId }
      }`,
      { slug: String(businessSlug || "").toLowerCase() }
    );
    const businessId = shopRes?.onlineShops?.[0]?.businessId;
    if (!businessId) return apiError("NOT_FOUND", "Store not found.", 404);

    const res = await cancelStoreReservation({
      businessId,
      reservationId,
      reason: body?.reason || "Cancelled by customer",
      isCustomer: true,
      customerAuthUserId: session.user.id,
    });
    if (!res.ok) return apiError(res.code || "CANCEL_FAILED", res.message, res.status || 422);
    return apiSuccess({ reservation: res.reservation });
  } catch (err) {
    console.error("POST cancel reservation failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to cancel reservation.", 500);
  }
}
