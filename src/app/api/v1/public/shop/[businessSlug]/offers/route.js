import { NextResponse } from "next/server";
import { apiError } from "@/lib/auth/session";
import { getPublicShopBySlug } from "@/lib/shop/public-service";
import { executeAdminGraphql as query } from "@/lib/firebase/dataconnectAdmin";

export async function GET(_req, { params }) {
  try {
    const { businessSlug } = await params;
    const shopRes = await getPublicShopBySlug(businessSlug);
    if (!shopRes.ok) {
      return apiError("SHOP_NOT_FOUND", shopRes.error || "Storefront not found.", 404);
    }
    const businessId = shopRes.data.shop.businessId;
    const now = Date.now();

    const data = await query(
      `query PublicOffersAndCoupons($businessId: UUID!) {
        onlineShops(where: { businessId: { eq: $businessId } }, limit: 1) {
          couponsJson
          offersJson
        }
      }`,
      { businessId }
    );

    const row = data.onlineShops?.[0] || {};
    let coupons = [];
    let offers = [];
    try {
      const rawCoupons = JSON.parse(row.couponsJson || "[]");
      if (Array.isArray(rawCoupons)) {
        coupons = rawCoupons
          .filter((c) => {
            if (!c || c.isActive === false) return false;
            if (c.startsAt && Date.parse(c.startsAt) > now) return false;
            if (c.endsAt && Date.parse(c.endsAt) < now) return false;
            return true;
          })
          .map((c) => ({
            id: c.id,
            code: c.code,
            title: c.title || c.code,
            description: c.description || "",
            discountType: c.discountType,
            discountValue: c.discountValue,
            minOrderAmount: c.minOrderAmount || 0,
            endsAt: c.endsAt || null,
          }));
      }
    } catch {}

    try {
      const rawOffers = JSON.parse(row.offersJson || "[]");
      if (Array.isArray(rawOffers)) {
        offers = rawOffers
          .filter((o) => {
            if (!o || o.isActive === false) return false;
            if (o.startsAt && Date.parse(o.startsAt) > now) return false;
            if (o.endsAt && Date.parse(o.endsAt) < now) return false;
            return true;
          })
          .map((o) => ({
            id: o.id,
            title: o.title,
            description: o.description || "",
            scope: o.scope || "STORE",
            discountType: o.discountType,
            discountValue: o.discountValue,
            minPurchaseAmount: o.minPurchaseAmount || 0,
            endsAt: o.endsAt || null,
          }));
      }
    } catch {}

    return NextResponse.json({ ok: true, coupons, offers });
  } catch (err) {
    console.error("GET public offers error:", err);
    return NextResponse.json({ error: "Unable to load offers." }, { status: 500 });
  }
}
