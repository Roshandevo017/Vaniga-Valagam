import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { updateKnowledgeBaseArticle } from "@/lib/admin/engagementService";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const PATCH = withApiTelemetry("ENGAGEMENT", "/api/v1/admin/knowledge-base/[articleId]", async (request, context) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  let body;
  try { body = await request.json(); } catch { return apiError("INVALID_JSON", "Invalid JSON.", 400); }
  try {
    const { articleId } = await context.params;
    const res = await updateKnowledgeBaseArticle(session, articleId, body);
    if (!res.ok) return apiError(res.code, res.message, res.status);
    return apiSuccess(res);
  } catch (err) {
    console.error("PATCH /api/v1/admin/knowledge-base/[articleId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update article.", 500);
  }
});
