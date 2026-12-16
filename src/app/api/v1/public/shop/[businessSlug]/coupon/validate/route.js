import { apiError, apiSuccess } from "@/lib/auth/session";
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from "@/lib/auth/rateLimit";
import { validatePublicCoupon } from "@/lib/shop/public-service";

export async function POST(request, context) {
  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const { businessSlug } = await context.params;
    const ip = getClientIp(request);
    const rl = checkRateLimit(`pub:coupon:${businessSlug}:${ip}`, { maxRequests: 30, windowMs: 60_000 });
    if (!rl.allowed) return rateLimitExceededResponse(rl.retryAfterSeconds);
    const result = await validatePublicCoupon(businessSlug, body);
    if (!result.ok) {
      return apiError("INVALID_COUPON", result.error, result.status || 422);
    }
    return apiSuccess(result.data);
  } catch (err) {
    console.error("POST /api/v1/public/shop/[businessSlug]/coupon/validate failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to validate coupon.", 500);
  }
}
