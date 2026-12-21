import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/rbac";
import {
  generateContentDraft,
  getAiContentStudioOverview,
  updateContentDraft,
} from "@/lib/ai/contentGenerator";

export async function GET() {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  try {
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
    if (action === "GENERATE") {
      const res = await generateContentDraft(session, body);
      return apiSuccess(res, 201);
    }
    if (action === "BULK_GENERATE") {
      const productIds = Array.isArray(body?.productIds) ? body.productIds.slice(0, 10) : [];
      const results = [];
      for (const productId of productIds) {
        const out = await generateContentDraft(session, { ...body, productId, contentType: "PRODUCT" });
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
