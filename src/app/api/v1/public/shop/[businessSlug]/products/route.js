import { NextResponse } from "next/server";
import { getPublicShopBySlug } from "@/lib/shop/public-service";
import {
  computeFilterFacets,
  filterProducts,
  parseFiltersFromSearchParams,
  sortProducts,
} from "@/lib/shop/filters";

export async function GET(request, { params }) {
  const { businessSlug } = await params;
  const url = new URL(request.url);
  const branch = url.searchParams.get("branch") || null;

  const shopResult = await getPublicShopBySlug(businessSlug, branch);
  if (!shopResult.ok) {
    return NextResponse.json(
      { success: false, error: { code: "SHOP_NOT_FOUND", message: shopResult.error } },
      { status: shopResult.status || 404 }
    );
  }

  const { shop, products } = shopResult.data;
  const filterState = parseFiltersFromSearchParams(url.searchParams);
  const query = url.searchParams.get("q") || "";
  const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get("limit") || "24", 10) || 24));

  const categoryObj = (shop.categories || []).find((c) => c.id === filterState.categoryId);
  const filtered = filterProducts(products, filterState, {
    categories: shop.categories || [],
    query,
  });
  const sorted = sortProducts(filtered, filterState.sort);

  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * limit;
  const items = sorted.slice(start, start + limit);

  const facets = computeFilterFacets(
    filterState.categoryId
      ? products.filter((p) => p.categoryId === filterState.categoryId)
      : products,
    categoryObj?.name || ""
  );

  return NextResponse.json({
    success: true,
    data: {
      businessId: shop.businessId,
      branchId: shop.fulfillmentBranchId,
      total,
      page: safePage,
      limit,
      totalPages,
      items,
      facets,
    },
  });
}
