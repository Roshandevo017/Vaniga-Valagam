import { USER_ROLES } from "@/lib/auth/rbac";
import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  DEFAULT_GEMINI_MODEL,
  generateGeminiText,
  isGeminiEnvKeyConfigured,
  resolveGeminiModel,
} from "@/lib/ai/geminiClient";

const TEST_PROMPT = "Reply with exactly: Gemini API connection successful.";

export async function GET() {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (session.user.role !== USER_ROLES.SUPER_ADMIN) {
    return apiError("FORBIDDEN", "Super Admin access required.", 403);
  }

  return apiSuccess({
    configured: isGeminiEnvKeyConfigured(),
    model: resolveGeminiModel(null, DEFAULT_GEMINI_MODEL),
  });
}

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (session.user.role !== USER_ROLES.SUPER_ADMIN) {
    return apiError("FORBIDDEN", "Super Admin access required.", 403);
  }

  if (!isGeminiEnvKeyConfigured()) {
    return apiError(
      "GEMINI_KEY_MISSING",
      "GEMINI_API_KEY is not configured in server environment variables.",
      503
    );
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const model = resolveGeminiModel(body?.model, DEFAULT_GEMINI_MODEL);
  const result = await generateGeminiText({
    model,
    prompt: TEST_PROMPT,
  });

  if (!result.ok) {
    return apiError(
      result.code || "GEMINI_CONNECTION_FAILED",
      result.error || "Unable to complete Gemini API connection test.",
      result.httpStatus || 502
    );
  }

  return apiSuccess({
    connected: true,
    model: result.model,
    prompt: TEST_PROMPT,
    response: result.text,
    exactMatch: result.text === "Gemini API connection successful.",
    latencyMs: result.latencyMs,
    usageMetadata: result.usageMetadata,
  });
}
