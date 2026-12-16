import { apiError, apiSuccess } from "@/lib/auth/session";
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from "@/lib/auth/rateLimit";
import { getPublicShopBySlug } from "@/lib/shop/public-service";
import { createStorefrontEnquiry } from "@/lib/shop/service";

export async function POST(request, context) {
  try {
    const { businessSlug } = await context.params;
    const ip = getClientIp(request);
    const rl = checkRateLimit(`pub:enq:${businessSlug}:${ip}`, { maxRequests: 10, windowMs: 10 * 60_000 });
    if (!rl.allowed) return rateLimitExceededResponse(rl.retryAfterSeconds);
    const shop = await getPublicShopBySlug(businessSlug);
    if (!shop?.businessId) {
      return apiError("Storefront not found.", 404, "SHOP_NOT_FOUND");
    }

    const body = await request.json();
    const enquiry = await createStorefrontEnquiry(shop.businessId, body, null);
    return apiSuccess({ enquiry: { id: enquiry.id, status: enquiry.status, createdAt: enquiry.createdAt } }, 201);
  } catch (err) {
    return apiError(err?.message || "Failed to submit enquiry.", err?.status || 500, err?.code || "INTERNAL_ERROR", err?.fieldErrors);
  }
}
