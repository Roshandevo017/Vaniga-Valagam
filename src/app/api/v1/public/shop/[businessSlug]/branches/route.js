import { NextResponse } from "next/server";
import { getPublicShopBySlug } from "@/lib/shop/public-service";
import { isValidCoordinates, sortBranchesWithDistance } from "@/lib/shop/location";

export async function GET(request, { params }) {
  const { businessSlug } = await params;
  const shopResult = await getPublicShopBySlug(businessSlug);
  if (!shopResult.ok) {
    return NextResponse.json(
      { success: false, error: { code: "SHOP_NOT_FOUND", message: shopResult.error } },
      { status: shopResult.status || 404 }
    );
  }

  const { shop } = shopResult.data;
  const url = new URL(request.url);
  const latParam = url.searchParams.get("lat");
  const lngParam = url.searchParams.get("lng");

  const hasCoords =
    latParam !== null &&
    lngParam !== null &&
    isValidCoordinates(Number(latParam), Number(lngParam));

  const userCoords = hasCoords ? { lat: Number(latParam), lng: Number(lngParam) } : null;
  const rawBranches = Array.isArray(shop.branches) ? shop.branches : [];
  const { branches, nearestBranchId } = sortBranchesWithDistance(
    rawBranches,
    userCoords,
    shop.mainBranchId || shop.fulfillmentBranchId
  );

  return NextResponse.json({
    success: true,
    data: {
      businessId: shop.businessId,
      businessSlug: shop.slug,
      mainBranchId: shop.mainBranchId || shop.fulfillmentBranchId || null,
      activeBranchId: shop.fulfillmentBranchId || null,
      nearestBranchId,
      branches,
    },
  });
}
