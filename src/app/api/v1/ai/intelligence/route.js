import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/rbac";
import { answerBusinessQuestion, buildBusinessIntelligence } from "@/lib/ai/intelligence";

export async function GET(request) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  if (!hasPermission(session.user?.permissions || [], "reports:read")) {
    return apiError("FORBIDDEN", "Reports permission required to access AI Insights.", 403);
  }

  const { searchParams } = new URL(request.url);
  const forceRefresh = searchParams.get("refresh") === "1";

  try {
    const data = await buildBusinessIntelligence(session.business.id, {
      authorizedBranchIds: (session.authorizedBranches || []).map((b) => b.id),
      forceRefresh,
    });
    return apiSuccess(data);
  } catch (err) {
    console.error("GET /api/v1/ai/intelligence failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to generate AI intelligence insights.", 500);
  }
}

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  if (!hasPermission(session.user?.permissions || [], "reports:read")) {
    return apiError("FORBIDDEN", "Reports permission required to ask AI Assistant.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Invalid JSON payload.", 400);
  }

  try {
    const res = await answerBusinessQuestion(session, body?.question);
    if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
    return apiSuccess(res);
  } catch (err) {
    console.error("POST /api/v1/ai/intelligence failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to answer question right now.", 500);
  }
}
