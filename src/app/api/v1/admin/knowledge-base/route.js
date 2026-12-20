import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { createKnowledgeBaseArticle, listKnowledgeBaseArticles } from "@/lib/admin/engagementService";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const GET = withApiTelemetry("ENGAGEMENT", "/api/v1/admin/knowledge-base", async (request) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  try {
    const { searchParams } = new URL(request.url);
    return apiSuccess(await listKnowledgeBaseArticles({ search: searchParams.get("q") || "", status: searchParams.get("status") || "ALL" }));
  } catch (err) {
    console.error("GET /api/v1/admin/knowledge-base failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load articles.", 500);
  }
});

export const POST = withApiTelemetry("ENGAGEMENT", "/api/v1/admin/knowledge-base", async (request) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  let body;
  try { body = await request.json(); } catch { return apiError("INVALID_JSON", "Invalid JSON.", 400); }
  try {
    const res = await createKnowledgeBaseArticle(session, body);
    if (!res.ok) return apiError(res.code, res.message, res.status);
    return apiSuccess(res, 201);
  } catch (err) {
    console.error("POST /api/v1/admin/knowledge-base failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to create article.", 500);
  }
});
