import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/rbac";
import {
  checkAiContentEntitlement,
  generateContentDraft,
  getAiContentStudioOverview,
  updateContentDraft,
} from "@/lib/ai/contentGenerator";
import { getGlobalAiConfig } from "@/lib/ai/config";

function checkContentRateLimit(key, limitPerHour) {
  const store = (globalThis.__vvAiRateLimit ||= new Map());
  const now = Date.now();
  const windowStart = now - 3_600_000;
  const hits = (store.get(key) || []).filter((ts) => ts > windowStart);
  if (hits.length >= limitPerHour) {
    store.set(key, hits);
    return false;
  }
  hits.push(now);
  store.set(key, hits);
  return true;
}

export async function GET() {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  if (
    !hasPermission(session.user?.permissions || [], "inventory:read") &&
    !hasPermission(session.user?.permissions || [], "inventory:write") &&
    !hasPermission(session.user?.permissions || [], "store:settings:manage")
  ) {
    return apiError("FORBIDDEN", "Content management permission required.", 403);
  }
  try {
    const entitlement = await checkAiContentEntitlement(session.business.id);
    if (!entitlement.allowed) {
      return apiError("FORBIDDEN", entitlement.reason || "AI Content Studio is unavailable on this plan.", 403);
    }
    return apiSuccess(await getAiContentStudioOverview(session.business.id));
  } catch (err) {
    console.error("GET /api/v1/ai/content failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load AI Content Studio.", 500);
  }
}

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  if (!hasPermission(session.user?.permissions || [], "inventory:write") && !hasPermission(session.user?.permissions || [], "store:settings:manage")) {
    return apiError("FORBIDDEN", "Content management permission required.", 403);
  }

  let body;
  try { body = await request.json(); } catch { return apiError("INVALID_JSON", "Invalid JSON.", 400); }

  const action = String(body?.action || "GENERATE").toUpperCase();
  try {
    const entitlement = await checkAiContentEntitlement(session.business.id);
    if (!entitlement.allowed) {
      return apiError("FORBIDDEN", entitlement.reason || "AI Content Studio is unavailable on this plan.", 403);
    }
    if (action === "GENERATE") {
      const cfg = await getGlobalAiConfig().catch(() => ({ rateLimitPerHour: 60 }));
      if (!checkContentRateLimit(`content:${session.business.id}`, Math.max(5, Number(cfg?.rateLimitPerHour || 60)))) {
        return apiError("RATE_LIMITED", "Hourly AI content generation limit reached.", 429);
      }
      const res = await generateContentDraft(session, body);
      if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res, 201);
    }
    if (action === "BULK_GENERATE") {
      const productIds = Array.isArray(body?.productIds) ? body.productIds.slice(0, 10) : [];
      if (productIds.length === 0) {
        return apiError("VALIDATION_ERROR", "Select at least one product to generate content.", 422);
      }
      const cfg = await getGlobalAiConfig().catch(() => ({ rateLimitPerHour: 60 }));
      if (!checkContentRateLimit(`content:${session.business.id}`, Math.max(5, Number(cfg?.rateLimitPerHour || 60)))) {
        return apiError("RATE_LIMITED", "Hourly AI content generation limit reached.", 429);
      }
      const results = [];
      for (const productId of productIds) {
        const out = await generateContentDraft(session, { ...body, productId, contentType: "PRODUCT" });
        if (!out.ok) return apiError("VALIDATION_ERROR", out.message, out.status || 422);
        if (out.ok) results.push(out.draft);
      }
      return apiSuccess({ generatedCount: results.length, drafts: results }, 201);
    }
    if (action === "APPROVE" || action === "REJECT" || action === "EDIT_DRAFT") {
      const res = await updateContentDraft(session, {
        draftId: body.draftId,
        status: action === "APPROVE" ? "APPROVED" : action === "REJECT" ? "REJECTED" : null,
        content: body.content || null,
      });
      if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res);
    }
    return apiError("VALIDATION_ERROR", `Unsupported action: ${action}`, 422);
  } catch (err) {
    console.error("POST /api/v1/ai/content failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to process content request.", 500);
  }
}
