import { invalidInput, validateDateRange } from "@/lib/admin/inputValidation";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { recordPlatformAudit } from "@/lib/admin/service";
import { isValidUuid } from "@/lib/branch/service";

function slugify(s) {
  return String(s || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 140);
}

// 1. Customer Management (Super Admin read-only tenant-scoped directory)
export async function listPlatformCustomers({ search = "", businessId = "ALL", branchId = "ALL", page = 1, pageSize = 20 } = {}) {
  const data = await executeAdminGraphql(
    `query GetPlatformCustomers {
      customers {
        id businessId branchId fullName phone email city state segment loyaltyTier loyaltyPoints totalOrders totalSpent lastPurchaseAt isActive createdAt
        business { id name }
      }
      businesses { id name status }
      branches { id businessId name }
    }`,
    {}
  );
  const businesses = (data?.businesses || []).filter((b) => b.status !== "ARCHIVED").sort((a, b) => a.name.localeCompare(b.name));
  const branchMap = new Map((data?.branches || []).map((b) => [b.id, b.name]));
  let rows = (data?.customers || []).map((c) => ({ ...c, branchName: c.branchId ? branchMap.get(c.branchId) || "-" : "All" }));
  if (businessId !== "ALL") rows = rows.filter((c) => c.businessId === businessId);
  if (branchId !== "ALL") rows = rows.filter((c) => c.branchId === branchId);
  if (search.trim()) {
    const q = search.trim().toLowerCase();
    rows = rows.filter((c) => [c.fullName, c.phone, c.email, c.business?.name].filter(Boolean).some((v) => String(v).toLowerCase().includes(q)));
  }
  rows.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  const safePage = Math.max(1, Number(page) || 1);
  const safeSize = Math.min(100, Math.max(1, Number(pageSize) || 20));
  return {
    customers: rows.slice((safePage - 1) * safeSize, safePage * safeSize),
    total: rows.length,
    page: safePage,
    pageSize: safeSize,
    businesses,
    branches: data?.branches || [],
  };
}

// 2. Feedback & Reviews (Moderation of ProductReview)
export async function listPlatformReviews({ status = "ALL", businessId = "ALL" } = {}) {
  const data = await executeAdminGraphql(
    `query GetAllReviews {
      productReviews(orderBy: [{ createdAt: DESC }], limit: 200) {
        id businessId customerId productId rating content status businessReply reportCount createdAt updatedAt
        business { id name }
        customer { id fullName }
        product { id name }
      }
      businesses { id name status }
    }`,
    {}
  );
  const all = data?.productReviews || [];
  let reviews = all;
  if (status !== "ALL") reviews = reviews.filter((r) => String(r.status || "").toUpperCase() === status);
  if (businessId !== "ALL") reviews = reviews.filter((r) => r.businessId === businessId);
  return {
    reviews,
    businesses: (data?.businesses || []).filter((b) => b.status !== "ARCHIVED"),
    counts: {
      total: all.length,
      pending: all.filter((r) => r.status === "PENDING").length,
      approved: all.filter((r) => r.status === "APPROVED").length,
      rejected: all.filter((r) => r.status === "REJECTED").length,
    },
  };
}

export async function moderatePlatformReview(session, reviewId, body) {
  if (!isValidUuid(reviewId)) return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid reviewId." };
  const nextStatus = String(body?.status || "").toUpperCase();
  if (!["APPROVED", "REJECTED", "PENDING"].includes(nextStatus)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Status must be APPROVED, REJECTED, or PENDING." };
  }
  const updated = await executeAdminGraphql(
    `mutation ModerateReview($id: UUID!, $status: String!, $updatedAt: Timestamp!) {
      productReview_updateMany(where: { id: { eq: $id } }, data: { status: $status, updatedAt: $updatedAt })
    }`,
    { id: reviewId, status: nextStatus, updatedAt: new Date().toISOString() }
  );
  if (updated.productReview_updateMany !== 1) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Review not found." };
  }
  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: "REVIEW_MODERATED",
    targetType: "PRODUCT_REVIEW",
    targetId: reviewId,
    reason: body?.reason || null,
    summary: `Moderated review ${reviewId.slice(0, 8)} → ${nextStatus}`,
  });
  return { ok: true, ...(await listPlatformReviews()) };
}

// 4. Knowledge Base Articles
export async function listKnowledgeBaseArticles({ search = "", status = "ALL" } = {}) {
  const data = await executeAdminGraphql(
    `query GetKbArticles {
      knowledgeBaseArticles(orderBy: [{ updatedAt: DESC }], limit: 200) {
        id slug title category audience summary content status isFeatured viewCount publishedAt createdAt updatedAt
      }
    }`,
    {}
  );
  let articles = data?.knowledgeBaseArticles || [];
  if (status !== "ALL") articles = articles.filter((a) => a.status === status);
  if (search.trim()) {
    const q = search.trim().toLowerCase();
    articles = articles.filter((a) => [a.title, a.category, a.summary].filter(Boolean).some((v) => String(v).toLowerCase().includes(q)));
  }
  return { articles };
}

export async function createKnowledgeBaseArticle(session, body) {
  const title = String(body?.title || "").trim().slice(0, 200);
  const category = String(body?.category || "General").trim().slice(0, 80);
  const audience = ["ALL", "BUSINESS_OWNER", "CUSTOMER"].includes(String(body?.audience || "").toUpperCase()) ? String(body.audience).toUpperCase() : "ALL";
  const status = ["DRAFT", "PUBLISHED", "ARCHIVED"].includes(String(body?.status || "").toUpperCase()) ? String(body.status).toUpperCase() : "DRAFT";
  const content = String(body?.content || "").trim();
  const summary = body?.summary ? String(body.summary).trim().slice(0, 300) : null;
  if (!title || !content) return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Title and content are required." };
  const slug = `${slugify(title)}-${Date.now().toString(36).slice(-4)}`;
  await executeAdminGraphql(
    `mutation InsertKbArticle($slug: String!, $title: String!, $category: String!, $audience: String!, $summary: String, $content: String!, $status: String!, $authorUserId: UUID, $publishedAt: Timestamp) {
      knowledgeBaseArticle_insert(data: { slug: $slug, title: $title, category: $category, audience: $audience, summary: $summary, content: $content, status: $status, authorUserId: $authorUserId, publishedAt: $publishedAt })
    }`,
    { slug, title, category, audience, summary, content, status, authorUserId: session.user.id, publishedAt: status === "PUBLISHED" ? new Date().toISOString() : null }
  );
  await recordPlatformAudit({ actorUserId: session.user.id, action: "KB_ARTICLE_CREATED", targetType: "KNOWLEDGE_BASE", summary: `Created article "${title}" (${status})` });
  return { ok: true, ...(await listKnowledgeBaseArticles()) };
}

export async function updateKnowledgeBaseArticle(session, articleId, body) {
  if (!isValidUuid(articleId)) return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid articleId." };
  const { knowledgeBaseArticle: existing } = await executeAdminGraphql(
    `query ArticleContent($id: UUID!) { knowledgeBaseArticle(id: $id) { title content } }`,
    { id: articleId }
  );
  if (!existing) return { ok: false, status: 404, code: "NOT_FOUND", message: "Article not found." };
  for (const field of ["title", "content"]) {
    const value = body?.[field] === undefined ? existing[field] : body[field];
    if (typeof value !== "string" || !value.trim()) return invalidInput("Article title and content cannot be empty.");
  }
  const status = ["DRAFT", "PUBLISHED", "ARCHIVED"].includes(String(body?.status || "").toUpperCase()) ? String(body.status).toUpperCase() : undefined;
  const now = new Date().toISOString();
  const updated = await executeAdminGraphql(
    `mutation UpdateKbArticle($id: UUID!, $title: String, $category: String, $audience: String, $summary: String, $content: String, $status: String, $publishedAt: Timestamp, $updatedAt: Timestamp!) {
      knowledgeBaseArticle_updateMany(where: { id: { eq: $id } }, data: { title: $title, category: $category, audience: $audience, summary: $summary, content: $content, status: $status, publishedAt: $publishedAt, updatedAt: $updatedAt })
    }`,
    { id: articleId, title: body?.title, category: body?.category, audience: body?.audience, summary: body?.summary, content: body?.content, status, publishedAt: status === "PUBLISHED" ? now : undefined, updatedAt: now }
  );
  if (updated.knowledgeBaseArticle_updateMany !== 1) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Article not found." };
  }
  await recordPlatformAudit({ actorUserId: session.user.id, action: "KB_ARTICLE_UPDATED", targetType: "KNOWLEDGE_BASE", targetId: articleId, summary: `Updated KB article ${articleId.slice(0, 8)}` });
  return { ok: true, ...(await listKnowledgeBaseArticles()) };
}

// 5. Marketing & Promotions (Platform-level only)
export async function listPlatformPromotions() {
  const data = await executeAdminGraphql(
    `query GetPlatformPromos {
      platformPromotions(orderBy: [{ createdAt: DESC }], limit: 100) {
        id name code description targetAudience targetPlanCode discountType discountValue startsAt endsAt isActive usageCount createdAt updatedAt
      }
    }`,
    {}
  );
  return { promotions: data?.platformPromotions || [] };
}

export async function createPlatformPromotion(session, body) {
  const name = String(body?.name || "").trim().slice(0, 150);
  const code = String(body?.code || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 40);
  const discountValue = Number(body?.discountValue || 0);
  const discountType = String(body?.discountType ?? "PERCENTAGE").toUpperCase();
  if (!["FIXED", "PERCENTAGE"].includes(discountType)) return invalidInput("Unsupported discount type.");
  const dates = validateDateRange(body);
  if (!dates.ok) return dates;
  if (!name || !code || !Number.isFinite(discountValue) || discountValue <= 0 || (discountType === "PERCENTAGE" && discountValue > 100)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Valid campaign name, code, and positive discount value are required. Percentage discounts cannot exceed 100%." };
  }
  await executeAdminGraphql(
    `mutation InsertPromo($name: String!, $code: String!, $description: String, $targetAudience: String!, $targetPlanCode: String, $discountType: String!, $discountValue: Float!, $startsAt: Timestamp, $endsAt: Timestamp, $createdByUserId: UUID) {
      platformPromotion_insert(data: { name: $name, code: $code, description: $description, targetAudience: $targetAudience, targetPlanCode: $targetPlanCode, discountType: $discountType, discountValue: $discountValue, startsAt: $startsAt, endsAt: $endsAt, isActive: true, createdByUserId: $createdByUserId })
    }`,
    {
      name, code,
      description: body?.description ? String(body.description).trim().slice(0, 500) : null,
      targetAudience: String(body?.targetAudience || "ALL_BUSINESSES").slice(0, 40),
      targetPlanCode: body?.targetPlanCode ? String(body.targetPlanCode).toUpperCase().slice(0, 40) : null,
      discountType, discountValue,
      startsAt: dates.startsAt,
      endsAt: dates.endsAt,
      createdByUserId: session.user.id,
    }
  );
  await recordPlatformAudit({ actorUserId: session.user.id, action: "PROMOTION_CREATED", targetType: "PLATFORM_PROMOTION", summary: `Created platform campaign "${name}" (${code})` });
  return { ok: true, ...(await listPlatformPromotions()) };
}

export async function togglePlatformPromotion(session, promoId, body) {
  if (!isValidUuid(promoId)) return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid promoId." };
  if (typeof body?.isActive !== "boolean") return invalidInput("isActive must be a boolean.");
  const isActive = body.isActive;
  const updated = await executeAdminGraphql(
    `mutation TogglePromo($id: UUID!, $isActive: Boolean!, $updatedAt: Timestamp!) {
      platformPromotion_updateMany(where: { id: { eq: $id } }, data: { isActive: $isActive, updatedAt: $updatedAt })
    }`,
    { id: promoId, isActive, updatedAt: new Date().toISOString() }
  );
  if (updated.platformPromotion_updateMany !== 1) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Promotion not found." };
  }
  await recordPlatformAudit({ actorUserId: session.user.id, action: isActive ? "PROMOTION_ACTIVATED" : "PROMOTION_DEACTIVATED", targetType: "PLATFORM_PROMOTION", targetId: promoId, summary: `${isActive ? "Activated" : "Deactivated"} platform campaign` });
  return { ok: true, ...(await listPlatformPromotions()) };
}
