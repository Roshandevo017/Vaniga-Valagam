import { apiError, apiSuccess } from "@/lib/auth/session";
import { getPublicShopBySlug } from "@/lib/shop/public-service";

export async function GET(_req, { params }) {
  try {
    const { businessSlug } = await params;
    const result = await getPublicShopBySlug(businessSlug);
    if (!result.ok) {
      return apiError(
        result.status === 404 ? "SHOP_NOT_FOUND" : "SHOP_ERROR",
        result.error || "Online shop is not available.",
        result.status || 404
      );
    }
    return apiSuccess(result.data);
  } catch (error) {
    console.error("GET /api/v1/public/shop/[businessSlug] error:", error);
    return apiError("INTERNAL_ERROR", "Failed to load online shop.", 500);
  }
}
