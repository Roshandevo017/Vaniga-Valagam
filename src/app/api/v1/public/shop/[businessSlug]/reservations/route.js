import { apiError, apiSuccess, getCustomerServerSession } from "@/lib/auth/session";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import {
  createStoreReservation,
  getBusinessPickupSettings,
  listReservations,
  releaseExpiredReservations,
} from "@/lib/pickup/service";

async function getShop(slug) {
  const res = await executeAdminGraphql(
    `query GetShopForResv($slug: String!) {
      onlineShops(where: { slug: { eq: $slug } }, limit: 1) {
        businessId shopName isEnabled isPublished
      }
    }`,
    { slug: String(slug || "").toLowerCase() }
  );
  return res?.onlineShops?.[0] || null;
}

export async function GET(_request, { params }) {
  const session = await getCustomerServerSession();
  const { businessSlug } = await params;
  try {
    const shop = await getShop(businessSlug);
    if (!shop?.businessId) return apiError("NOT_FOUND", "Store not found.", 404);

    await releaseExpiredReservations(shop.businessId);
    const settings = await getBusinessPickupSettings(shop.businessId);

    if (!session?.authenticated) {
      return apiSuccess({ settings, reservations: [] });
    }

    const all = await listReservations({ businessId: shop.businessId });
    const mine = all.filter((r) => r.customerAuthUserId === session.user.id);
    return apiSuccess({ settings, reservations: mine });
  } catch (err) {
    console.error("GET public shop reservations failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load store reservations.", 500);
  }
}

export async function POST(request, { params }) {
  const { businessSlug } = await params;
  const session = await getCustomerServerSession();

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const shop = await getShop(businessSlug);
    if (!shop?.businessId) return apiError("NOT_FOUND", "Store not found.", 404);

    let customerId = null;
    if (session?.authenticated) {
      const cRes = await executeAdminGraphql(
        `query FindCustForResv($businessId: UUID!, $authUserId: UUID!) {
          customers(where: { _and: [{ businessId: { eq: $businessId } }, { authUserId: { eq: $authUserId } }] }, limit: 1) { id }
        }`,
        { businessId: shop.businessId, authUserId: session.user.id }
      );
      customerId = cRes?.customers?.[0]?.id || null;
    }

    const res = await createStoreReservation({
      businessId: shop.businessId,
      businessName: shop.shopName,
      branchId: body?.branchId,
      items: body?.items,
      customerName: body?.customerName || session?.user?.fullName || "",
      customerPhone: body?.customerPhone || "",
      customerId,
      customerAuthUserId: session?.authenticated ? session.user.id : null,
      notes: body?.notes || "",
    });
    if (!res.ok) return apiError(res.code || "RESERVATION_FAILED", res.message, res.status || 422);
    return apiSuccess({ reservation: res.reservation }, 201);
  } catch (err) {
    console.error("POST public shop reservations failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to create reservation.", 500);
  }
}
