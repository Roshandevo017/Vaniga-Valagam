import { apiError, apiSuccess, getCustomerServerSession } from "@/lib/auth/session";
import { getPublicShopBySlug } from "@/lib/shop/public-service";
import { resolveStoreCustomer } from "@/lib/shop/customer-identity";
import { executeAdminGraphql as query } from "@/lib/firebase/dataconnectAdmin";
import { isValidUuid } from "@/lib/branch/service";
import crypto from "node:crypto";

export async function GET(request, context) {
  try {
    const { businessSlug: slug } = await context.params;
    const result = await getPublicShopBySlug(slug);
    if (!result.ok) return apiError("NOT_FOUND", "Store not found.", 404);
    const productId = new URL(request.url).searchParams.get("productId");
    if (!isValidUuid(productId) || !result.data.products.some(p => p.id === productId)) return apiError("NOT_FOUND", "Product not found.", 404);
    const data = await query(`query PublishedReviews($businessId: UUID!, $productId: UUID!) { productReviews(where: {businessId: {eq: $businessId}, productId: {eq: $productId}, status: {eq: "APPROVED"}}) { id rating content businessReply createdAt } }`, { businessId: result.data.shop.businessId, productId });
    return apiSuccess({ reviews: data.productReviews || [] });
  } catch { return apiError("REVIEWS_UNAVAILABLE", "Reviews unavailable.", 503); }
}

export async function POST(request, context) {
  try {
    const { businessSlug: slug } = await context.params;
    const result = await getPublicShopBySlug(slug);
    if (!result.ok) return apiError("NOT_FOUND", "Store not found.", 404);
    const session = await getCustomerServerSession();
    const customer = await resolveStoreCustomer(session, result.data.shop.businessId);
    if (!customer) return apiError("UNAUTHORIZED", "Sign in with a verified identity linked to your customer profile.", 401);
    let body; try { body = await request.json(); } catch { return apiError("INVALID_JSON", "Invalid JSON.", 400); }
    if (!isValidUuid(body.productId) || !result.data.products.some(p => p.id === body.productId)) return apiError("NOT_FOUND", "Product not found.", 404);
    const variables = { businessId: result.data.shop.businessId, customerId: customer.id, productId: body.productId };
    if (body.action === "review") {
      const content = String(body.content || "").trim();
      if (!Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5 || !content || content.length > 4000) return apiError("VALIDATION_ERROR", "Rating must be 1–5 and feedback 1–4000 characters.", 422);
      await query(`mutation SubmitProductReview($businessId: UUID!, $customerId: UUID!, $productId: UUID!, $rating: Int!, $content: String!) {
        productReview_insert(data: {businessId: $businessId, customerId: $customerId, productId: $productId, rating: $rating, content: $content})
      }`, { ...variables, rating: body.rating, content });
    } else if (body.action === "report") {
      if (!isValidUuid(body.reviewId)) return apiError("VALIDATION_ERROR", "Invalid review.", 422);
      const reason = String(body.reason || "Inappropriate content").trim().slice(0, 255);
      const hash = crypto.createHash("sha256").update(`${variables.businessId}:${customer.id}:${body.reviewId}`).digest("hex");
      const auditId = `${hash.slice(0,8)}-${hash.slice(8,12)}-4${hash.slice(13,16)}-a${hash.slice(17,20)}-${hash.slice(20,32)}`;
      await query(`mutation ReportProductReview($businessId: UUID!, $productId: UUID!, $id: UUID!, $auditId: UUID!, $actor: UUID!, $reason: String!) @transaction {
        productReview_updateMany(where: {id: {eq: $id}, businessId: {eq: $businessId}, productId: {eq: $productId}, status: {eq: "APPROVED"}}, data: {reportCount_update: {inc: 1}, updatedAt_expr: "request.time"}) @check(expr: "this == 1", message: "Review unavailable.")
        platformAuditLog_insert(data: {id: $auditId, actorUserId: $actor, action: "PRODUCT_REVIEW_REPORTED", targetType: "PRODUCT_REVIEW", targetId: $id, summary: $reason})
      }`, { businessId: variables.businessId, productId: body.productId, id: body.reviewId, auditId, actor: session.user.id, reason });
    } else if (body.action === "wishlist") {
      if (typeof body.active !== "boolean") return apiError("VALIDATION_ERROR", "active must be a boolean.", 422);
      const data = await query(`query FindWishlist($businessId: UUID!, $customerId: UUID!, $productId: UUID!) { customerWishlists(where: {businessId: {eq: $businessId}, customerId: {eq: $customerId}, productId: {eq: $productId}}, limit: 1) { id } }`, variables);
      if (data.customerWishlists?.[0]) await query(`mutation UpdateWishlist($id: UUID!, $active: Boolean!) { customerWishlist_update(id: $id, data: {isActive: $active, updatedAt_expr: "request.time"}) }`, { id: data.customerWishlists[0].id, active: body.active });
      else await query(`mutation AddWishlist($businessId: UUID!, $customerId: UUID!, $productId: UUID!, $active: Boolean!) { customerWishlist_insert(data: {businessId: $businessId, customerId: $customerId, productId: $productId, isActive: $active}) }`, { ...variables, active: body.active });
    } else return apiError("VALIDATION_ERROR", "Unsupported action.", 422);
    return apiSuccess({ saved: true });
  } catch { return apiError("ENGAGEMENT_FAILED", "Unable to save. Refresh and retry.", 503); }
}
