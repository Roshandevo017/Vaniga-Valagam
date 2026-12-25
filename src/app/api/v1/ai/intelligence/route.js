import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/rbac";
import { answerBusinessQuestion, buildBusinessIntelligence, checkAiEntitlement } from "@/lib/ai/intelligence";
import { getGlobalAiConfig } from "@/lib/ai/config";

function checkAiHourlyRateLimit(key, limitPerHour) {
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
    const entitlement = await checkAiEntitlement(session.business.id);
    if (!entitlement.allowed) {
      return apiError("FORBIDDEN", entitlement.reason || "AI Insights is unavailable on this plan.", 403);
    }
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
    const entitlement = await checkAiEntitlement(session.business.id);
    if (!entitlement.allowed) {
      return apiError("FORBIDDEN", entitlement.reason || "AI Assistant is unavailable on this plan.", 403);
    }
    const cfg = await getGlobalAiConfig().catch(() => ({ rateLimitPerHour: 60 }));
    const limit = Math.max(5, Number(cfg?.rateLimitPerHour || 60));
    if (!checkAiHourlyRateLimit(`intel:${session.business.id}`, limit)) {
      return apiError("RATE_LIMITED", "Hourly AI query limit reached. Please try again later.", 429);
    }
    const res = await answerBusinessQuestion(session, body?.question);
    if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
    return apiSuccess(res);
  } catch (err) {
    console.error("POST /api/v1/ai/intelligence failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to answer question right now.", 500);
  }
}
