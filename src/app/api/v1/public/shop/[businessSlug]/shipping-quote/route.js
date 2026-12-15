import { apiError, apiSuccess } from "@/lib/auth/session";
import { quotePublicShipping } from "@/lib/shop/public-service";

export async function POST(request, context) {
  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const { businessSlug } = await context.params;
    const result = await quotePublicShipping(businessSlug, body);
    if (!result.ok) {
      return apiError("SHIPPING_UNAVAILABLE", result.error, result.status || 422);
    }
    return apiSuccess(result.data);
  } catch (err) {
    console.error("POST /api/v1/public/shop/[businessSlug]/shipping-quote failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to calculate shipping quote.", 500);
  }
}
